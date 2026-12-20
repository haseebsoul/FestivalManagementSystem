import mongoose from "mongoose";
import Event from "../../models/Event.js";import Entry from "../../models/Entry.js";import Session from "../../models/Session.js";import Venue from "../../models/Venue.js";import Invitation from "../../models/Invitation.js";import Payment from "../../models/Payment.js";import Invoice from "../../models/Invoice.js";import RefundInstallment from "../../models/RefundInstallment.js";import JudgeAssignment from "../../models/JudgeAssignment.js";import Attendance from "../../models/Attendance.js";
import {withTransaction,touchEventWrites,touchParticipantWrites} from "../task2/transactionService.js";import {getFestivalNow} from "../task2/clockProcessor.js";import {settleWaitingClaims} from "../task2/settlementService.js";import {unlockTeamForEntry} from "../task2/rosterLockService.js";import {createTask2Notice} from "../task2/notificationService.js";import {ensureInvoiceForConfirmedEntry} from "./billingService.js";import {runIdempotent} from "./idempotencyService.js";
function httpError(message,statusCode=400,code="INVALID_INPUT",details=null){const e=new Error(message);e.statusCode=statusCode;e.code=code;if(details)e.details=details;return e;}
function requireId(value){if(!mongoose.isValidObjectId(value))throw httpError("Invalid event identifier.",400,"INVALID_INPUT");}
async function cancelInvoiceAndPayments(entry,clock,reason,session){
 let invoice=await Invoice.findOne({entryId:entry._id}).session(session);
 if(!invoice&&entry.status==="confirmed"){await ensureInvoiceForConfirmedEntry(entry._id,session);invoice=await Invoice.findOne({entryId:entry._id}).session(session);}
 if(!invoice)return null;
 const [verifiedRows,pendingRows,refundRows]=await Promise.all([
  Payment.aggregate([{$match:{invoiceId:invoice._id,status:"verified"}},{$group:{_id:null,total:{$sum:"$amountPaisa"}}}]).session(session),
  Payment.aggregate([{$match:{invoiceId:invoice._id,status:"pending"}},{$group:{_id:null,total:{$sum:"$amountPaisa"}}}]).session(session),
  RefundInstallment.aggregate([{$match:{invoiceId:invoice._id}},{$group:{_id:null,total:{$sum:"$amountPaisa"}}}]).session(session)
 ]);
 const verified=verifiedRows[0]?.total||0,pendingAmount=pendingRows[0]?.total||0,refunded=refundRows[0]?.total||0;
 const doc=await Invoice.findById(invoice._id).session(session);doc.status="void";doc.settledAt=null;doc.refundEntitlementPaisa=verified;doc.refundedPaisa=refunded;doc.withdrawalType="cancellation";doc.withdrawnAt=clock;doc.voidReason=reason;doc.version+=1;await doc.save({session});
 const pending=await Payment.find({invoiceId:invoice._id,status:"pending"}).session(session);
 for(const payment of pending){payment.status="void";payment.voidedAt=clock;payment.version+=1;await payment.save({session});}
 return {entryId:String(entry._id),preCancellationVerifiedPaisa:verified,preCancellationPendingPaisa:pendingAmount,refundEntitlementPaisa:verified,alreadyRefundedPaisa:refunded,remainingRefundPaisa:Math.max(0,verified-refunded)};
}
export async function cancelPublishedEvent({eventId,adminId,reason,idempotencyKey}){
 requireId(eventId);if(!mongoose.isValidObjectId(adminId))throw httpError("Invalid administrator identifier.",400);
 const why=String(reason||"").trim();if(!why||why.length>1000)throw httpError("A cancellation reason between 1 and 1,000 characters is required.",422);
 return withTransaction(async session=>runIdempotent({session,operationType:"event.cancel",scope:"event:"+String(eventId),actorId:adminId,clientKey:idempotencyKey,request:{eventId:String(eventId),reason:why},execute:async()=>{
  const event=await Event.findById(eventId).session(session);if(!event||event.publicationStatus!=="Published")throw httpError("Published event not found.",404,"NOT_FOUND");
  if(event.cancelledAt)throw httpError("A cancelled event cannot be reopened or cancelled again.",409,"EVENT_ALREADY_CANCELLED");
  const clock=await getFestivalNow(session);if(clock>=event.closingAt||event.attendanceOpenedAt||await Attendance.exists({eventId}).session(session))throw httpError("An event cannot be cancelled after attendance opens.",409,"ATTENDANCE_ALREADY_OPEN");
  await touchEventWrites(event._id,session);const entries=await Entry.find({eventId}).sort({submittedAt:1,sequence:1}).session(session);const refundSummary=[];let entriesWithdrawn=0;
  for(const entry of entries){
   const refund=await cancelInvoiceAndPayments(entry,clock,why,session);if(refund)refundSummary.push(refund);
   if(entry.status==="confirmed"||entry.status==="waiting"){await touchParticipantWrites(entry.memberIds,session);entry.status="withdrawn";entry.active=false;entry.withdrawnAt=clock;entry.withdrawnBy=adminId;entry.withdrawalReason=why;await entry.save({session});await unlockTeamForEntry(entry.teamId,entry._id,clock,session);entriesWithdrawn+=1;}
   const changeId="event-cancelled:"+String(event._id);
   for(const memberId of entry.memberIds)await createTask2Notice({recipientId:memberId,eventId:event._id,eventCode:event.code,entryId:entry._id,teamId:entry.teamId,changeId,action:"withdrawn",reason:why,title:"Festival event cancelled",message:"Event "+event.code+" was cancelled. Reason: "+why,session});
  }
  const invitations=await Invitation.find({eventId,status:"pending"}).session(session);
  for(const invitation of invitations){invitation.status="revoked";invitation.revokedAt=clock;invitation.outcomeActorId=adminId;await invitation.save({session});const changeId="event-cancelled-invitation:"+String(invitation._id);for(const recipientId of [invitation.recipientId,invitation.senderId])await createTask2Notice({recipientId,eventId,eventCode:event.code,teamId:invitation.teamId,changeId,action:"invitation-revoked",title:"Competition invitation cancelled",message:"An invitation for "+event.code+" ended because the event was cancelled.",session});}
  const scheduled=await Session.findOne({eventId}).session(session);let releasedVenueId=null;if(scheduled){releasedVenueId=String(scheduled.venueId);await Venue.updateOne({_id:scheduled.venueId},{$inc:{version:1}},{session});await Session.deleteOne({_id:scheduled._id},{session});}
  const released=await JudgeAssignment.updateMany({eventId,status:"active"},{$set:{status:"released",releasedAt:clock,releaseReason:"Event cancelled: "+why},$inc:{version:1}},{session});
  event.cancelledAt=clock;event.cancelledBy=adminId;event.cancellationReason=why;await event.save({session});
  const settlement=await settleWaitingClaims(session,clock);
  return {event:{id:String(event._id),code:event.code,title:event.title,cancelledAt:clock,cancellationReason:why},entriesWithdrawn,pendingInvitationsRevoked:invitations.length,releasedVenueId,releasedJudges:released.modifiedCount,refundSummary,settlement};
 }}));
}
