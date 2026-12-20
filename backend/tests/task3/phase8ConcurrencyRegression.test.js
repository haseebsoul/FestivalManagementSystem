import {after,before,beforeEach,describe,it} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import mongoose from "mongoose";
import {MongoMemoryReplSet} from "mongodb-memory-server";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Entry from "../../src/models/Entry.js";
import Invoice from "../../src/models/Invoice.js";
import Payment from "../../src/models/Payment.js";
import RefundInstallment from "../../src/models/RefundInstallment.js";
import Venue from "../../src/models/Venue.js";
import Session,{ScheduleIdempotency} from "../../src/models/Session.js";
import JudgeAssignment from "../../src/models/JudgeAssignment.js";
import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import Notification from "../../src/models/Notification.js";
import Registration from "../../src/models/Registration.js";
import Team from "../../src/models/Team.js";
import Invitation from "../../src/models/Invitation.js";
import {withTransaction} from "../../src/services/task2/transactionService.js";
import {settleWaitingClaims} from "../../src/services/task2/settlementService.js";
import {submitEventEntry} from "../../src/services/task2/entryService.js";
import {runIdempotent} from "../../src/services/task3/idempotencyService.js";
import {scheduleEvent,moveEvent} from "../../src/services/task3/schedulingService.js";
import {verifyPayment} from "../../src/services/task3/billingService.js";
import {createRefundInstallment} from "../../src/services/task3/settlementTask3Service.js";
import {cancelPublishedEvent} from "../../src/services/task3/cancellationService.js";

let repl,seq=0,admin,organizer,participant;
const pkt=(hour,minute=0)=>new Date(Date.UTC(2027,4,8,hour-5,minute));
const key=prefix=>prefix+"-"+(++seq);
before(async()=>{repl=await MongoMemoryReplSet.create({replSet:{count:1}});await mongoose.connect(repl.getUri());await Promise.all([User.init(),Event.init(),Festival.init(),Entry.init(),Invoice.init(),Payment.init(),RefundInstallment.init(),Venue.init(),Session.init(),JudgeAssignment.init(),ScheduleIdempotency.init(),IdempotencyKey.init(),Notification.init(),Registration.init(),Team.init(),Invitation.init()]);});
beforeEach(async()=>{await Promise.all([ScheduleIdempotency.deleteMany({}),IdempotencyKey.deleteMany({}),Notification.deleteMany({}),Invitation.deleteMany({}),Team.deleteMany({}),Registration.deleteMany({}),RefundInstallment.deleteMany({}),Payment.deleteMany({}),Invoice.deleteMany({}),Entry.deleteMany({}),JudgeAssignment.deleteMany({}),Session.deleteMany({}),Venue.deleteMany({}),Event.deleteMany({}),Festival.deleteMany({}),User.deleteMany({})]);await Festival.create({profileId:"P27",title:"Concurrency regression",firstFestivalDate:new Date("2027-05-08T00:00:00Z"),festivalClockAt:pkt(8),timezone:"Asia/Karachi"});admin=await makeUser("admin");organizer=await makeUser("organizer");participant=await makeUser("participant");});
after(async()=>{await mongoose.disconnect();await repl?.stop();});
async function makeUser(role){seq++;return User.create({name:role+" "+seq,email:role+seq+"@phase8.test",passwordHash:"hash",role,university:role==="participant"?"Concurrency University":undefined,academicDivision:role==="participant"?"A":undefined});}
async function makeEvent(){seq++;return Event.create({code:"P8"+seq,title:"Concurrency Event "+seq,description:"Regression fixture",format:"Workshop",capacity:1,fee:0,openingAt:pkt(7),closingAt:pkt(17),organizerId:organizer._id,publicationStatus:"Published",publishedAt:pkt(6)});}
async function makeVenue(){seq++;return Venue.create({code:"P8V"+seq,name:"Concurrency Hall "+seq,location:"Campus",capacity:10,facilities:[]});}
async function schedule(event,venue,start=9,end=10,expectedVersion=0,expectedVenueVersion=venue.version,idempotencyKey=key("schedule")){return scheduleEvent({eventId:event._id,organizerId:organizer._id,venueId:venue._id,startsAt:pkt(start),endsAt:pkt(end),expectedVersion,expectedVenueVersion,idempotencyKey});}
async function makeEntry(event){const snapshot={participantId:participant._id,name:participant.name,email:participant.email,division:"A"};return Entry.create({eventId:event._id,eventCode:event.code,format:"Workshop",teamId:null,memberIds:[participant._id],originalRoster:[snapshot],originalCaptainId:participant._id,originalCaptainSnapshot:snapshot,submissionDivision:"A",divisionRankSnapshot:1,submittedAt:pkt(7),sequence:1,status:"confirmed",active:true,confirmedAt:pkt(8)});}
async function makeWaitingEntry(event){const entry=await makeEntry(event);entry.status="waiting";entry.confirmedAt=null;await entry.save();return entry;}
function expectConflict(result){return result.status==="rejected"&&result.reason?.statusCode===409;}
describe("Task 3 Phase 8 concurrency and regression",()=>{
it("allows exactly one concurrent booking of the same venue slot",async()=>{const first=await makeEvent(),second=await makeEvent(),venue=await makeVenue();const results=await Promise.allSettled([schedule(first,venue,9,10,0,0,key("double-a")),schedule(second,venue,9,10,0,0,key("double-b"))]);assert.equal(results.filter(x=>x.status==="fulfilled").length,1);assert.equal(results.filter(expectConflict).length,1);assert.equal(await Session.countDocuments({venueId:venue._id}),1);assert.equal((await Venue.findById(venue._id)).version,1);});
it("rejects the losing concurrent move with STALE_VERSION when the target slot was free",async()=>{const event=await makeEvent(),oldVenue=await makeVenue(),targetVenue=await makeVenue();await schedule(event,oldVenue,9,10,0,0,key("initial"));const input={eventId:event._id,organizerId:organizer._id,venueId:targetVenue._id,startsAt:pkt(11),endsAt:pkt(12),expectedVersion:1,expectedVenueVersion:0};const results=await Promise.allSettled([moveEvent({...input,idempotencyKey:key("move-a")}),moveEvent({...input,idempotencyKey:key("move-b")})]);assert.equal(results.filter(x=>x.status==="fulfilled").length,1);const rejected=results.filter(x=>x.status==="rejected");assert.equal(rejected.length,1);assert.equal(rejected[0].reason.statusCode,409);assert.equal(rejected[0].reason.code,"STALE_VERSION");const saved=await Session.findOne({eventId:event._id}).lean();assert.equal(saved.version,2);assert.equal(String(saved.venueId),String(targetVenue._id));});
it("replays identical idempotent requests and rejects changed payloads or operations",async()=>{let executions=0;const execute=()=>withTransaction(session=>runIdempotent({session,operationType:"phase8.write",scope:"record:one",actorId:organizer._id,clientKey:"phase8-shared-key",request:{amount:10},execute:async()=>{executions+=1;return {savedValue:10};}}));const first=await execute(),replay=await execute();assert.equal(first.savedValue,10);assert.equal(replay.savedValue,10);assert.equal(replay.idempotentReplay,true);assert.equal(executions,1);await assert.rejects(withTransaction(session=>runIdempotent({session,operationType:"phase8.write",scope:"record:one",actorId:organizer._id,clientKey:"phase8-shared-key",request:{amount:11},execute:async()=>({savedValue:11})})),e=>e.code==="IDEMPOTENCY_KEY_REUSED"&&e.statusCode===409);await assert.rejects(withTransaction(session=>runIdempotent({session,operationType:"phase8.other-operation",scope:"record:one",actorId:organizer._id,clientKey:"phase8-shared-key",request:{amount:10},execute:async()=>({savedValue:10})})),e=>e.code==="IDEMPOTENCY_KEY_REUSED"&&e.statusCode===409);});
it("atomically prevents concurrent duplicate payment verification",async()=>{const event=await makeEvent(),entry=await makeEntry(event);const invoice=await Invoice.create({entryId:entry._id,eventId:event._id,memberId:participant._id,basePaisa:1000,discountPaisa:0,totalPaisa:1000,status:"pending",confirmedAt:pkt(8),earlyBirdEligible:false,version:0});const payment=await Payment.create({entryId:entry._id,invoiceId:invoice._id,amountPaisa:1000,reference:"P8-VERIFY-REF",normalizedReference:"p8-verify-ref",status:"pending",submittedBy:participant._id,version:0});const results=await Promise.allSettled([verifyPayment({paymentId:payment._id,adminId:admin._id,expectedVersion:0,idempotencyKey:key("verify-a")}),verifyPayment({paymentId:payment._id,adminId:admin._id,expectedVersion:0,idempotencyKey:key("verify-b")})]);assert.equal(results.filter(x=>x.status==="fulfilled").length,1);assert.equal(results.filter(expectConflict).length,1);assert.equal((await Payment.findById(payment._id)).status,"verified");assert.equal((await Invoice.findById(invoice._id)).status,"settled");assert.equal(await Payment.countDocuments({entryId:entry._id,status:"verified"}),1);});
it("atomically blocks concurrent refund installments that exceed the remaining entitlement",async()=>{const event=await makeEvent(),entry=await makeEntry(event);const invoice=await Invoice.create({entryId:entry._id,eventId:event._id,memberId:participant._id,basePaisa:1000,discountPaisa:0,totalPaisa:1000,status:"void",confirmedAt:pkt(8),earlyBirdEligible:false,refundEntitlementPaisa:1000,refundedPaisa:0,withdrawalType:"voluntary",withdrawnAt:pkt(9),version:0});const results=await Promise.allSettled([createRefundInstallment({entryId:entry._id,adminId:admin._id,amountPaisa:700,transactionId:"P8-REFUND-A",expectedInvoiceVersion:0,idempotencyKey:key("refund-a")}),createRefundInstallment({entryId:entry._id,adminId:admin._id,amountPaisa:700,transactionId:"P8-REFUND-B",expectedInvoiceVersion:0,idempotencyKey:key("refund-b")})]);assert.equal(results.filter(x=>x.status==="fulfilled").length,1);assert.equal(results.filter(expectConflict).length,1);const total=await RefundInstallment.aggregate([{$match:{invoiceId:invoice._id}},{$group:{_id:null,total:{$sum:"$amountPaisa"}}}]);assert.equal(total[0].total,700);assert.ok(total[0].total<=1000);assert.equal((await Invoice.findById(invoice._id)).refundedPaisa,700);});
it("serializes concurrent overlapping schedules for a shared confirmed participant",async()=>{
 const first=await makeEvent(),second=await makeEvent();
 await makeEntry(first);
 await makeEntry(second);
 const firstVenue=await makeVenue(),secondVenue=await makeVenue();

 const results=await Promise.allSettled([
  schedule(first,firstVenue,9,10,0,0,key("participant-race-a")),
  schedule(second,secondVenue,9,10,0,0,key("participant-race-b"))
 ]);

 assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
 const rejected=results.filter(x=>x.status==="rejected");
 assert.equal(rejected.length,1);
 assert.equal(rejected[0].reason.code,"PARTICIPANT_TIME_CONFLICT");

 const sessions=await Session.find({
  eventId:{$in:[first._id,second._id]}
 }).lean();

 assert.equal(sessions.length,1);
});

it("serializes concurrent overlapping moves for shared active judges",async()=>{
 const first=await makeEvent(),second=await makeEvent();

 await Event.updateMany(
  {_id:{$in:[first._id,second._id]}},
  {$set:{format:"Competition"}}
 );

 const oldFirst=await makeVenue(),oldSecond=await makeVenue();
 const targetFirst=await makeVenue(),targetSecond=await makeVenue();

 await schedule(first,oldFirst,9,10,0,0,key("judge-initial-a"));
 await schedule(second,oldSecond,11,12,0,0,key("judge-initial-b"));

 const judges=await Promise.all([
  makeUser("judge"),
  makeUser("judge"),
  makeUser("judge")
 ]);

 for(const event of [first,second]){
  const eventSession=await Session.findOne({eventId:event._id});
  await JudgeAssignment.create(judges.map(judge=>({
   eventId:event._id,
   sessionId:eventSession._id,
   judgeId:judge._id,
   assignedBy:admin._id,
   status:"active",
   assignedAt:pkt(8),
   version:0
  })));
 }

 const move=(event,venue,suffix)=>moveEvent({
  eventId:event._id,
  organizerId:organizer._id,
  venueId:venue._id,
  startsAt:pkt(13),
  endsAt:pkt(14),
  expectedVersion:1,
  expectedVenueVersion:0,
  idempotencyKey:key(suffix)
 });

 const results=await Promise.allSettled([
  move(first,targetFirst,"judge-move-a"),
  move(second,targetSecond,"judge-move-b")
 ]);

 assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
 const rejected=results.filter(x=>x.status==="rejected");
 assert.equal(rejected.length,1);
 assert.equal(rejected[0].reason.code,"JUDGE_TIME_CONFLICT");

 const sessions=await Session.find({
  eventId:{$in:[first._id,second._id]}
 }).lean();

 assert.equal(sessions.length,2);
 assert.equal(
  sessions.filter(item=>item.startsAt.getTime()===pkt(13).getTime()).length,
  1
 );
});

it("keeps scheduling and cancellation consistent when they run concurrently",async()=>{
 const event=await makeEvent();
 const venue=await makeVenue();

 const results=await Promise.allSettled([
  schedule(event,venue,9,10,0,0,key("schedule-cancel-race")),
  cancelPublishedEvent({
   eventId:event._id,
   adminId:admin._id,
   reason:"Concurrent cancellation regression",
   idempotencyKey:key("cancel-race")
  })
 ]);

 assert.equal(
  results[1].status,
  "fulfilled",
  results[1].status==="rejected" ? String(results[1].reason) : ""
 );

 const savedEvent=await Event.findById(event._id).lean();
 assert.ok(savedEvent.cancelledAt);
 assert.equal(await Session.countDocuments({eventId:event._id}),0);
});
it("rejects a new entry when its scheduled session overlaps another confirmed session",async()=>{
 const existing=await makeEvent();
 await makeEntry(existing);
 const existingVenue=await makeVenue();
 await schedule(existing,existingVenue,9,10,0,0,key("entry-existing"));

 const target=await makeEvent();
 const targetVenue=await makeVenue();
 await schedule(target,targetVenue,9,10,0,0,key("entry-target"));

 await assert.rejects(
  submitEventEntry(participant._id,target.code,{},key("entry-conflict")),
  error=>error.statusCode===409&&error.code==="PARTICIPANT_TIME_CONFLICT"
 );

 assert.equal(await Entry.countDocuments({eventId:target._id}),0);
});

it("allows an overlapping participant to join the waiting list without immediate confirmation",async()=>{
 const existing=await makeEvent();
 await makeEntry(existing);
 const existingVenue=await makeVenue();
 await schedule(existing,existingVenue,9,10,0,0,key("waitlist-overlap-existing"));

 const target=await makeEvent();
 const targetVenue=await makeVenue();
 await schedule(target,targetVenue,9,10,0,0,key("waitlist-overlap-target"));

 const occupyingParticipant=await makeUser("participant");
 const snapshot={
  participantId:occupyingParticipant._id,
  name:occupyingParticipant.name,
  email:occupyingParticipant.email,
  division:"A"
 };

 await Entry.create({
  eventId:target._id,
  eventCode:target.code,
  format:"Workshop",
  teamId:null,
  memberIds:[occupyingParticipant._id],
  originalRoster:[snapshot],
  originalCaptainId:occupyingParticipant._id,
  originalCaptainSnapshot:snapshot,
  submissionDivision:"A",
  divisionRankSnapshot:1,
  submittedAt:pkt(7),
  sequence:1,
  status:"confirmed",
  active:true,
  confirmedAt:pkt(8)
 });

  // Direct fixture insertion bypasses allocateEventSequence; synchronize the event counter.
  await Event.updateOne(
   {_id:target._id},
   {$set:{task2EntrySequence:1}}
  );

 const result=await submitEventEntry(
  participant._id,
  target.code,
  {},
  key("waitlist-overlap-applicant")
 );

 assert.equal(result.entry.status,"waiting");
 assert.equal(result.entry.active,true);
 assert.equal(
  await Entry.countDocuments({
   eventId:target._id,
   status:"waiting",
   active:true
  }),
  1
 );
});
it("keeps a waiting claim unpromoted when its scheduled session overlaps another event",async()=>{
 const existing=await makeEvent();
 await makeEntry(existing);
 const existingVenue=await makeVenue();
 await schedule(existing,existingVenue,9,10,0,0,key("waiting-existing"));

 const target=await makeEvent();
 const targetVenue=await makeVenue();
 await schedule(target,targetVenue,9,10,0,0,key("waiting-target"));
 const waiting=await makeWaitingEntry(target);

 await withTransaction(session=>settleWaitingClaims(session,pkt(8)));

 const saved=await Entry.findById(waiting._id);
 assert.equal(saved.status,"waiting");
 assert.equal(saved.active,true);
});

it("serializes scheduling against a concurrent waiting-list promotion",async()=>{
 const existing=await makeEvent();
 await makeEntry(existing);
 const existingVenue=await makeVenue();
 await schedule(existing,existingVenue,9,10,0,0,key("barrier-existing"));

 const target=await makeEvent();
 const waiting=await makeWaitingEntry(target);
 const targetVenue=await makeVenue();

 const results=await Promise.allSettled([
  schedule(target,targetVenue,9,10,0,0,key("barrier-schedule")),
  withTransaction(session=>settleWaitingClaims(session,pkt(8)))
 ]);

 assert.equal(results[1].status,"fulfilled");
 if(results[0].status==="rejected"){
  assert.equal(results[0].reason.code,"PARTICIPANT_TIME_CONFLICT");
 }

 const savedSession=await Session.findOne({eventId:target._id});
 const savedEntry=await Entry.findById(waiting._id);

 assert.ok(
  (savedSession && savedEntry.status==="waiting") ||
  (!savedSession && savedEntry.status==="confirmed"),
  "A participant must never be confirmed into overlapping scheduled sessions."
 );
});
it("verifies sequential transaction reads and writes do not use Promise.all",async()=>{const read=relative=>readFile(new URL(relative,import.meta.url),"utf8");const [allowance,entry,invitation,settlement,cancellation]=await Promise.all([read("../../src/services/task2/allowanceService.js"),read("../../src/services/task2/entryService.js"),read("../../src/services/task2/invitationService.js"),read("../../src/services/task2/settlementService.js"),read("../../src/services/task3/cancellationService.js")]);assert.doesNotMatch(allowance,/Promise\.all\s*\(/);assert.doesNotMatch(settlement,/Promise\.all\s*\(/);assert.doesNotMatch(cancellation,/Promise\.all\s*\(/);const entryTransaction=entry.slice(entry.indexOf("withTransaction(async"),entry.indexOf("export async function getParticipantAvailability"));assert.ok(entryTransaction.length>0);assert.doesNotMatch(entryTransaction,/Promise\.all\s*\(/);const invitationTransactions=invitation.slice(invitation.indexOf("withTransaction(async"),invitation.indexOf("export async function listParticipantInvitations"));assert.ok(invitationTransactions.length>0);assert.doesNotMatch(invitationTransactions,/Promise\.all\s*\(/);});
});
