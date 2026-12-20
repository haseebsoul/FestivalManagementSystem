import {after,before,beforeEach,describe,it} from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {MongoMemoryReplSet} from "mongodb-memory-server";
import User from "../../src/models/User.js";import Event from "../../src/models/Event.js";import Festival from "../../src/models/Festival.js";import Venue from "../../src/models/Venue.js";import Session from "../../src/models/Session.js";import Attendance from "../../src/models/Attendance.js";import JudgeAssignment from "../../src/models/JudgeAssignment.js";import EvaluationVersion from "../../src/models/EvaluationVersion.js";import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import {assignJudges,getAssignedEventEntries,getJudgeWorkspace,submitEvaluation} from "../../src/services/task3/judgeService.js";
import {moveEvent} from "../../src/services/task3/schedulingService.js";
let repl,serial=0,admin,owner,judges=[],participants=[];
const pkt=(h,m=0)=>new Date(Date.UTC(2027,4,8,h-5,m));
before(async()=>{repl=await MongoMemoryReplSet.create({replSet:{count:1}});await mongoose.connect(repl.getUri());await Promise.all([User.init(),Event.init(),Festival.init(),Venue.init(),Session.init(),Attendance.init(),JudgeAssignment.init(),EvaluationVersion.init(),IdempotencyKey.init()]);});
beforeEach(async()=>{await Promise.all([IdempotencyKey.deleteMany({}),EvaluationVersion.collection.deleteMany({}),JudgeAssignment.deleteMany({}),Attendance.deleteMany({}),Session.deleteMany({}),Venue.deleteMany({}),Event.deleteMany({}),Festival.deleteMany({}),User.deleteMany({})]);await Festival.create({profileId:"P27",title:"Judging test",firstFestivalDate:new Date("2027-05-08T00:00:00Z"),festivalClockAt:pkt(8),timezone:"Asia/Karachi"});admin=await user("admin");owner=await user("organizer");judges=[];participants=[];for(let i=0;i<4;i++)judges.push(await user("judge"));for(let i=0;i<4;i++)participants.push(await user("participant"));});
after(async()=>{await mongoose.disconnect();await repl?.stop();});
async function user(role){serial++;return User.create({name:role+" "+serial,email:role+serial+"@judging.test",passwordHash:"hash",role,university:role==="participant"?"Judging University":undefined,academicDivision:role==="participant"?"A":undefined});}
async function event(code){return Event.create({code,title:code,description:"Judge fixture",format:"Competition",capacity:2,fee:100,openingAt:pkt(7),closingAt:pkt(17),organizerId:owner._id,publicationStatus:"Published",publishedAt:pkt(6)});}
async function venue(){serial++;return Venue.create({code:"JV"+serial,name:"Judge Venue "+serial,location:"Campus",capacity:40,facilities:[]});}
async function scheduled(eventDoc,venueDoc,start=9,end=10){return Session.create({eventId:eventDoc._id,venueId:venueDoc._id,startsAt:pkt(start),endsAt:pkt(end),assignedBy:owner._id,version:1});}
const key=()=> "judge-key-"+(++serial);
async function assign(eventDoc,ids=judges.slice(0,3)){return assignJudges({eventId:eventDoc._id,judgeIds:ids.map(x=>x._id),adminId:admin._id,idempotencyKey:key()});}
async function eligibleAttendance(eventDoc,sessionDoc,venueDoc,qualified=true){
 const roster=participants.slice(0,2).map(u=>({participantId:u._id,name:u.name,email:u.email,division:"A",captain:u===participants[0]}));
 return Attendance.create({eventId:eventDoc._id,entryId:new mongoose.Types.ObjectId(),sessionId:sessionDoc._id,venueId:venueDoc._id,format:"Competition",sessionSnapshot:{startsAt:sessionDoc.startsAt,endsAt:sessionDoc.endsAt,venueName:venueDoc.name,venueLocation:venueDoc.location},rosterSnapshot:roster,attendanceMarks:roster.map(x=>({participantId:x.participantId,status:"present"})),lockedAt:pkt(18),status:"finalized",finalizedAt:pkt(18),finalizedBy:admin._id,presentCount:2,requiredPresentCount:2,qualified,version:3});
}
describe("Task 3 Phase 5 judge assignments",()=>{
 it("requires exactly three distinct registered judges",async()=>{const e=await event("JUDGECNT");const v=await venue();await scheduled(e,v);await assert.rejects(assignJudges({eventId:e._id,judgeIds:judges.map(x=>x._id),adminId:admin._id,idempotencyKey:key()}),e=>e.statusCode===422);await assert.rejects(assignJudges({eventId:e._id,judgeIds:[judges[0]._id,judges[0]._id,judges[1]._id],adminId:admin._id,idempotencyKey:key()}),e=>e.statusCode===422);const result=await assign(e);assert.equal(result.assignments.length,3);});
 it("scopes judge workspaces and eligible entries to the judge's own assignments and qualified teams",async()=>{const e=await event("JUDGESCOPE");const v=await venue();const s=await scheduled(e,v);await assign(e);await eligibleAttendance(e,s,v,true);await eligibleAttendance(e,s,v,false);const workspace=await getJudgeWorkspace(judges[0]._id);assert.equal(workspace.length,1);assert.equal(workspace[0].entries.length,1);await assert.rejects(getAssignedEventEntries({eventId:e._id,judgeId:judges[3]._id}),e=>e.code==="FORBIDDEN");});
 it("locks all assignments on the first submitted evaluation and prevents reassignment",async()=>{const e=await event("JUDGELOCK");const v=await venue();const s=await scheduled(e,v);await assign(e);const attendance=await eligibleAttendance(e,s,v,true);const result=await submitEvaluation({entryId:attendance.entryId,judgeId:judges[0]._id,scores:{design:80,execution:75,impact:90},idempotencyKey:key()});assert.ok(result.evaluation.submittedAt);assert.equal(await JudgeAssignment.countDocuments({eventId:e._id,status:"active",lockedAt:{$ne:null}}),3);await assert.rejects(assignJudges({eventId:e._id,judgeIds:judges.slice(1,4).map(x=>x._id),adminId:admin._id,idempotencyKey:key()}),e=>e.code==="JUDGE_ASSIGNMENTS_LOCKED");});
 it("serializes concurrent overlapping assignments for shared judges across different events",async()=>{
  const first=await event("JUDGECONCURRENT1");const firstVenue=await venue();await scheduled(first,firstVenue,9,10);
  const second=await event("JUDGECONCURRENT2");const secondVenue=await venue();await scheduled(second,secondVenue,9,10);
  const requests=[
   assignJudges({eventId:first._id,judgeIds:judges.slice(0,3).map(x=>x._id),adminId:admin._id,idempotencyKey:key()}),
   assignJudges({eventId:second._id,judgeIds:[judges[0]._id,judges[1]._id,judges[3]._id],adminId:admin._id,idempotencyKey:key()})
  ];
  const outcomes=await Promise.allSettled(requests);
  assert.equal(outcomes.filter(x=>x.status==="fulfilled").length,1);
  const rejected=outcomes.find(x=>x.status==="rejected");
  assert.equal(rejected.reason.code,"JUDGE_TIME_CONFLICT");
  assert.equal(await JudgeAssignment.countDocuments({status:"active"}),3);
 }); it("rejects moving assigned judges into an overlapping session at another venue and exposes only minimal conflict details",async()=>{const first=await event("JUDGEOVERLAP1");const firstVenue=await venue();await scheduled(first,firstVenue,9,10);await assign(first);const second=await event("JUDGEOVERLAP2");const secondVenue=await venue();await scheduled(second,secondVenue,11,12);await assign(second);await assert.rejects(moveEvent({eventId:second._id,organizerId:owner._id,venueId:secondVenue._id,startsAt:pkt(9,30),endsAt:pkt(10,30),expectedVersion:1,expectedVenueVersion:0,idempotencyKey:key()}),e=>{assert.equal(e.code,"JUDGE_TIME_CONFLICT");assert.deepEqual(Object.keys(e.details).sort(),["endsAt","judgeId","startsAt"]);assert.equal(String(e.details.judgeId),String(judges[0]._id));return true;});});
});
