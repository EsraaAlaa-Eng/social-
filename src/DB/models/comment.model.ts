import  { models , model} from "mongoose"
import { HydratedDocument, Schema, Types } from "mongoose"
import { IPost } from "./Post.model"

export interface IComment{
    postId: Types.ObjectId | Partial<IPost>;
    commentId?:Types.ObjectId
    tags?:Types.ObjectId[]
    likes?: Types.ObjectId[]
    content?: string
    attachments?: string[]

    createdBy:Types.ObjectId
    freezedBy?: Types.ObjectId
    freezedAt?:Date
    restoredBy?: Types.ObjectId
    restoredAt?: Date
    createdAt?: Date
    updatedAt?: Date
    
}
export type HCommentDocument = HydratedDocument<IComment>

export const commentSchema = new Schema<IComment>({

    tags: [{ type: Schema.Types.ObjectId
        , ref: 'User',
    } ],
    
    likes:[{ type: Schema.Types.ObjectId
        , ref: 'User',
       } ],
    
    content: {
        type: String,
        minLength: 6, maxLength: 500000,
        required: function () {
            return !this.attachments?.length
        }
        
    },
  
    
    attachments: { type: [String]  },
    
   postId: {
        type: Schema.Types.ObjectId
        , ref: 'Post',
        required:true
    },
    commentId:{
        type: Schema.Types.ObjectId
        , ref: 'Comment'
    },
    
    createdBy: {
        type: Schema.Types.ObjectId
        , ref: 'User',
        required:true
    },
    
    freezedBy: {
        type: Schema.Types.ObjectId
        , ref: 'User'
    },
    
    freezedAt: { type:Date },
    
    restoredBy: {
        type: Schema.Types.ObjectId
        , ref: 'User'
    },
    
    restoredAt: { type: Date },


}, {
    timestamps: true,
    strictQuery: true,
    toObject: { virtuals: true },
    toJSON:{virtuals:true}
})

commentSchema.virtual('reply', {
  localField: '_id',
  foreignField: 'commentId',
  ref: 'Comment',
  justOne:true
})




export const CommentModel = models.Comment ||model<IComment>('Comment', commentSchema)