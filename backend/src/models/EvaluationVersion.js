import mongoose from "mongoose";
const evaluationVersionSchema = new mongoose.Schema({
 eventId:{type:mongoose.Schema.Types.ObjectId,ref:"Event",required:true,immutable:true},
 sessionId:{type:mongoose.Schema.Types.ObjectId,ref:"Session",required:true,immutable:true},
 entryId:{type:mongoose.Schema.Types.ObjectId,ref:"Entry",required:true,immutable:true},
 judgeId:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 version:{type:Number,required:true,min:1,validate:Number.isInteger,immutable:true},
 status:{type:String,enum:["submitted"],default:"submitted",required:true,immutable:true},
 submittedAt:{type:Date,required:true,immutable:true},
 submissionHash:{type:String,required:true,maxlength:64,immutable:true}
},{timestamps:true});
evaluationVersionSchema.index({entryId:1,judgeId:1,version:1},{unique:true,name:"judge_entry_evaluation_version"});
evaluationVersionSchema.index({eventId:1,submittedAt:1},{name:"event_first_evaluation_lock"});
export default mongoose.models.EvaluationVersion || mongoose.model("EvaluationVersion",evaluationVersionSchema);
