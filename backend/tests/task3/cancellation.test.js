import {after,before,beforeEach,describe,it} from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {MongoMemoryReplSet} from "mongodb-memory-server";
import User from "../../src/models/User.js";import Event from "../../src/models/Event.js";import Festival from "../../src/models/Festival.js";import Venue from "../../src/models/Venue.js";import Session from "../../src/models/Session.js";import Entry from "../../src/models/Entry.js";import Invoice from "../../src/models/Invoice.js";import Payment from "../../src/models/Payment.js";import RefundInstallment from "../../src/models/RefundInstallment.js";import JudgeAssignment from "../../src/models/JudgeAssignment.js";import Invitation from "../../src/models/Invitation.js";import Team from "../../src/models/Team.js";import Notification from "../../src/models/Notification.js";import Attendance from "../../src/models/Attendance.js";import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import {cancelPublishedEvent} from "../../src/services/task3/cancellationService.js";import {createRefundInstallment} from "../../src/services/task3/settlementTask3Service.js";import {getProgram,scheduleEvent} from "../../src/services/task3/schedulingService.js";
let repl,seq=0,admin,owner,judge,people=[];
const OPEN=new Date("2027-05-08T02:00:00Z"),CLOSE=new Date("2027-05-08T10:00:00Z"),CLOCK=new Date("2027-05-08T07:00:00Z");
const pkt=(h,m=0)=>new Date(Date.UTC(2027,4,8,h-5,m));
before(async()=>{repl=await MongoMemoryReplSet.create({replSet:{count:1}});await mongoose.connect(repl.getUri());await Promise.all([User.init(),Event.init(),Festival.init(),Venue.init(),Session.init(),Entry.init(),Invoice.init(),Payment.init(),RefundInstallment.init(),JudgeAssignment.init(),Invitation.init(),Team.init(),Notification.init(),Attendance.init(),IdempotencyKey.init()]);});
beforeEach(async()=>{await Promise.all([IdempotencyKey.deleteMany({}),Notification.deleteMany({}),Invitation.deleteMany({}),Team.deleteMany({}),JudgeAssignment.deleteMany({}),RefundInstallment.deleteMany({}),Payment.deleteMany({}),Invoice.deleteMany({}),Entry.deleteMany({}),Session.deleteMany({}),Venue.deleteMany({}),Event.deleteMany({}),Festival.deleteMany({}),User.deleteMany({})]);await Festival.create({profileId:"P27",title:"Cancellation test",firstFestivalDate:new Date("2027-05-08T00:00:00Z"),festivalClockAt:CLOCK,timezone:"Asia/Karachi"});admin=await user("admin");owner=await user("organizer");judge=await user("judge");people=[];for(let i=0;i<4;i++)people.push(await user("participant"));});
after(async()=>{await mongoose.disconnect();await repl?.stop();});
async function user(role){seq++;return User.create({name:role+" "+seq,email:role+seq+"@cancel.test",passwordHash:"hash",role,university:role==="participant"?"Cancellation University":undefined,academicDivision:role==="participant"?"A":undefined});}
async function makeEvent(code){return Event.create({code,title:code,description:"Cancellation fixture",format:"Workshop",capacity:10,fee:11,openingAt:OPEN,closingAt:CLOSE,organizerId:owner._id,publicationStatus:"Published",publishedAt:new Date("2027-05-08T01:00:00Z")});}
async function makeEntry(event,userDoc,status,sequence){const snap={participantId:userDoc._id,name:userDoc.name,email:userDoc.email,division:"A"};return Entry.create({eventId:event._id,eventCode:event.code,format:"Workshop",teamId:null,memberIds:[userDoc._id],originalRoster:[snap],originalCaptainId:userDoc._id,originalCaptainSnapshot:snap,submissionDivision:"A",divisionRankSnapshot:1,submittedAt:CLOCK,sequence,status,active:status==="confirmed"||status==="waiting",confirmedAt:status==="confirmed"?CLOCK:null});}
async function setupEvent(){const event=await makeEvent("CANCEL"+(++seq));const venue=await Venue.create({code:"CV"+seq,name:"Cancel Venue "+seq,location:"Campus",capacity:50,facilities:[]});const session=await Session.create({eventId:event._id,venueId:venue._id,startsAt:pkt(9),endsAt:pkt(10),assignedBy:owner._id,version:1});return {event,venue,session};}
const key=()=> "cancel-key-"+(++seq);
describe("Task 3 Phase 5 event cancellation",()=>{
 it("cancels before attendance opens, withdraws active entries, revokes invitations and releases venue and judges",async()=>{
  const {event,venue,session}=await setupEvent();const active=await makeEntry(event,people[0],"confirmed",1);const waiting=await makeEntry(event,people[1],"waiting",2);
  const invoice=await Invoice.create({entryId:active._id,eventId:event._id,memberId:people[0]._id,basePaisa:1100,discountPaisa:0,totalPaisa:1100,status:"settled",confirmedAt:CLOCK,earlyBirdEligible:false,settledAt:CLOCK,version:0});
  await Payment.create({entryId:active._id,invoiceId:invoice._id,amountPaisa:1001,reference:"VERIFIED-A",normalizedReference:"verified-a",status:"verified",submittedBy:people[0]._id,verifiedBy:admin._id,verifiedAt:CLOCK});
  await Payment.create({entryId:active._id,invoiceId:invoice._id,amountPaisa:99,reference:"PENDING-A",normalizedReference:"pending-a",status:"pending",submittedBy:people[0]._id});
  await JudgeAssignment.create({eventId:event._id,sessionId:session._id,judgeId:judge._id,assignedBy:admin._id,status:"active",assignedAt:CLOCK,version:0});
  const team=await Team.create({eventId:event._id,eventCode:event.code,name:"Cancel Team",normalizedName:"cancel team",captainId:people[2]._id,memberIds:[people[2]._id,people[3]._id],memberSnapshots:[{participantId:people[2]._id,name:people[2].name,email:people[2].email,division:"A"},{participantId:people[3]._id,name:people[3].name,email:people[3].email,division:"A"}]});
  await Invitation.create({teamId:team._id,eventId:event._id,eventCode:event.code,senderId:people[2]._id,recipientId:people[3]._id,recipientEmail:people[3].email,tokenHash:"cancel-token-"+seq,status:"pending",expiresAt:new Date("2027-05-09T00:00:00Z")});
  const result=await cancelPublishedEvent({eventId:event._id,adminId:admin._id,reason:"Venue safety issue",idempotencyKey:key()});
  assert.equal(result.entriesWithdrawn,2);assert.equal(result.releasedVenueId,String(venue._id));assert.equal(result.releasedJudges,1);assert.equal(result.pendingInvitationsRevoked,1);
  assert.equal((await Entry.findById(active._id)).status,"withdrawn");assert.equal((await Entry.findById(waiting._id)).status,"withdrawn");
  assert.equal((await Session.findById(session._id)),null);assert.equal((await Venue.findById(venue._id)).version,1);
  assert.equal((await JudgeAssignment.findOne({eventId:event._id})).status,"released");assert.equal((await Invitation.findOne({teamId:team._id})).status,"revoked");
  const voidedPayment=await Payment.findOne({entryId:active._id,reference:"PENDING-A"});assert.equal(voidedPayment.status,"void");assert.equal(voidedPayment.version,1);
  const summary=result.refundSummary.find(x=>x.entryId===String(active._id));assert.equal(summary.preCancellationVerifiedPaisa,1001);assert.equal(summary.preCancellationPendingPaisa,99);assert.equal(summary.refundEntitlementPaisa,1001);
  const program=await getProgram();assert.ok(program.cancellations.some(x=>x.eventId===String(event._id)));assert.equal(program.unscheduled.some(x=>x.id===String(event._id)),false);
  await assert.rejects(scheduleEvent({eventId:event._id,organizerId:owner._id,venueId:venue._id,startsAt:pkt(11),endsAt:pkt(12),expectedVersion:0,expectedVenueVersion:1,idempotencyKey:key()}),e=>e.statusCode===404);
 });
 it("upgrades a prior voluntary refund entitlement to 100 percent on cancellation without erasing installments",async()=>{
  const {event}=await setupEvent();const prior=await makeEntry(event,people[0],"withdrawn",1);
  const invoice=await Invoice.create({entryId:prior._id,eventId:event._id,memberId:people[0]._id,basePaisa:1100,discountPaisa:0,totalPaisa:1100,status:"void",confirmedAt:CLOCK,earlyBirdEligible:false,refundEntitlementPaisa:900,refundedPaisa:900,withdrawalType:"voluntary",withdrawnAt:CLOCK,version:1});
  await Payment.create({entryId:prior._id,invoiceId:invoice._id,amountPaisa:1001,reference:"OLD-VERIFIED",normalizedReference:"old-verified",status:"verified",submittedBy:people[0]._id,verifiedBy:admin._id,verifiedAt:CLOCK});
  await RefundInstallment.create({entryId:prior._id,invoiceId:invoice._id,amountPaisa:900,transactionId:"OLD-REFUND-TX",issuedBy:admin._id,issuedAt:CLOCK});
  const result=await cancelPublishedEvent({eventId:event._id,adminId:admin._id,reason:"Festival cancelled",idempotencyKey:key()});
  const updated=await Invoice.findById(invoice._id);assert.equal(updated.refundEntitlementPaisa,1001);assert.equal(updated.refundedPaisa,900);
  const refund=result.refundSummary.find(x=>x.entryId===String(prior._id));assert.equal(refund.remainingRefundPaisa,101);
  const installment=await createRefundInstallment({entryId:prior._id,adminId:admin._id,amountPaisa:101,transactionId:"FINAL-REFUND-TX",expectedInvoiceVersion:updated.version,idempotencyKey:key()});
  assert.equal(installment.remainingRefundPaisa,0);assert.equal((await RefundInstallment.aggregate([{$match:{invoiceId:invoice._id}},{$group:{_id:null,total:{$sum:"$amountPaisa"}}}]))[0].total,1001);
 });
 it("settles eligible waiting claims in other events but never promotes a cancelled event claim",async()=>{
  const {event}=await setupEvent();const cancelledWaiting=await makeEntry(event,people[0],"waiting",1);
  const other=await makeEvent("OTHER"+(++seq));const otherWaiting=await makeEntry(other,people[1],"waiting",1);
  await cancelPublishedEvent({eventId:event._id,adminId:admin._id,reason:"Cancelled",idempotencyKey:key()});
  assert.equal((await Entry.findById(cancelledWaiting._id)).status,"withdrawn");
  assert.equal((await Entry.findById(otherWaiting._id)).status,"confirmed");
 });
 it("allows cancellation at registration close but rejects it after attendance has opened",async()=>{
  const first=await setupEvent();await Festival.updateOne({profileId:"P27"},{$set:{festivalClockAt:CLOSE}});
  const cancelled=await cancelPublishedEvent({eventId:first.event._id,adminId:admin._id,reason:"Late cancellation",idempotencyKey:key()});
  assert.ok(cancelled.event.cancelledAt);
  assert.ok((await Event.findById(first.event._id)).cancelledAt);
  await Festival.updateOne({profileId:"P27"},{$set:{festivalClockAt:CLOCK}});
  const second=await setupEvent();await Attendance.create({eventId:second.event._id,entryId:new mongoose.Types.ObjectId(),sessionId:second.session._id,venueId:second.venue._id,format:"Workshop",sessionSnapshot:{startsAt:second.session.startsAt,endsAt:second.session.endsAt,venueName:second.venue.name,venueLocation:second.venue.location},rosterSnapshot:[{participantId:people[0]._id,name:people[0].name,email:people[0].email,division:"A",captain:true}],attendanceMarks:[{participantId:people[0]._id,status:"unmarked"}],lockedAt:CLOCK,status:"open",version:0});
  await assert.rejects(cancelPublishedEvent({eventId:second.event._id,adminId:admin._id,reason:"Too late",idempotencyKey:key()}),e=>e.code==="ATTENDANCE_ALREADY_OPEN");
 });
});
