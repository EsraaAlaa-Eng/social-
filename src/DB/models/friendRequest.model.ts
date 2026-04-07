import  { models , model} from "mongoose"
import { HydratedDocument, Schema, Types } from "mongoose"
export enum status {
    pending = 'pending',
     accepted = 'accepted',
    rejected = 'rejected'
}

export interface IFriendRequest{
  

    createdBy: Types.ObjectId
    sendTo:Types.ObjectId
   
acceptedAt?:Date
    createdAt?: Date
    updatedAt?: Date
    status:status
    
}
export type HFriendRequestDocument = HydratedDocument<IFriendRequest>

export const friendRequestSchema = new Schema<IFriendRequest>({


    sendTo:{
        type: Schema.Types.ObjectId
        , ref: 'User'
    },
    
    createdBy: {
        type: Schema.Types.ObjectId
        , ref: 'User',
        required:true
    },
    status: {
        type: String,
        enum: status,
        default: status.pending
    },
    acceptedAt: { type: Date },


}, {
    timestamps: true,
    strictQuery: true,
    
})





export const FriendRequestModel = models.FriendRequest ||model<IFriendRequest>('FriendRequest', friendRequestSchema)