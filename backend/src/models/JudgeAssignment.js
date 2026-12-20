import mongoose from "mongoose";
const judgeAssignmentSchema = new mongoose.Schema({
 eventId:{type:mongoose.Schema.Types.ObjectId,ref:"Event",required:true,immutable:true},
 sessionId:{type:mongoose.Schema.Types.ObjectId,ref:"Session",required:true,immutable:true},
 judgeId:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 assignedBy:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 status:{type:String,enum:["active","released"],default:"active",required:true},
 assignedAt:{type:Date,required:true,immutable:true}, releasedAt:{type:Date,default:null},
 releaseReason:{type:String,trim:true,maxlength:500,default:null}, lockedAt:{type:Date,default:null},
 version:{type:Number,default:0,min:0,validate:Number.isInteger,required:true}
},{timestamps:true});
judgeAssignmentSchema.index({eventId:1,judgeId:1},{unique:true,name:"one_active_judge_per_event",partialFilterExpression:{status:"active"}});
judgeAssignmentSchema.index({judgeId:1,status:1,eventId:1},{name:"judge_active_assignment_lookup"});
export default mongoose.models.JudgeAssignment || mongoose.model("JudgeAssignment",judgeAssignmentSchema);
