import { HydratedDocument, model, models, Schema, Types } from "mongoose";


export enum allowCommentsEnum {
    allow = 'allow',
    deny = 'deny'
    
}
export enum postPrivacyEnum {
    public = 'public',
    friends = 'friends',
    onlyMe = 'only-me'
}

export enum likeEnum {
    like = 'like',
    unlike ='unlike'
}
export interface IPost{
    tags?:Types.ObjectId[]
    likes?: Types.ObjectId[]
    except?: Types.ObjectId[]
    only?: Types.ObjectId[]
    content?: string
    attachments?: string[]
    assetFolderId: string[]
    allowComment: allowCommentsEnum,
    postPrivacy: postPrivacyEnum
    createdBy:Types.ObjectId
    freezedBy?: Types.ObjectId
    freezedAt?:Date 
    restoredBy?: Types.ObjectId
    restoredAt?: Date
    createdAt?: Date
    updatedAt?: Date
    
}
export type HPostDocument = HydratedDocument<IPost>

const postSchema = new Schema<IPost>({

    tags: [{ type: Schema.Types.ObjectId
        , ref: 'User',
    } ],
    
    likes: [{ type: Schema.Types.ObjectId
        , ref: 'User',
    } ],
    
    content: {
        type: String,
        minLength: 6, maxLength: 500000,
        required: function () {
            return !this.attachments?.length
        }
        
    },
    assetFolderId: {
        type: [String],
        required:true
    },
    
    attachments: { type: [String]  },
    
    allowComment: {
        type: String, 
        enum: Object.values(allowCommentsEnum),
        default:allowCommentsEnum.allow
    },
    
    postPrivacy: {
        type: String,
        enum: Object.values(postPrivacyEnum),
        default:postPrivacyEnum.public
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
    except: [{
        type: Schema.Types.ObjectId
        , ref: 'User'
    }],
    only: [{
        type: Schema.Types.ObjectId
        , ref: 'User'
    }]

}, {
    timestamps: true,
    strictQuery: true,
    toObject: { virtuals: true },
    toJSON:{virtuals:true}
})
postSchema.virtual('comments', {
    localField:'_id',
    foreignField:'postId',
    ref: 'Comment',
    justOne:true
} )



export const PostModel= models.Post ||model<IPost>('Post', postSchema)