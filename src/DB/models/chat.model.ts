import { HydratedDocument, model, models, Schema, Types } from "mongoose";
export interface IMessage{
    content: string 
    createdBy: Types.ObjectId
    createdAt?: Date
    updatedAt?: Date

}

export type IMessageDocument = HydratedDocument<IMessage>

export interface IChat{
    //OVO ONE TO ONE CHAT (one versus one )
    participants: Types.ObjectId[]
    messages: IMessage[]
    // ovm (one versus many)
    group?: string
    group_image?: string
    roomId?: string
    //------------------------- common
    createdBy: Types.ObjectId
    createdAt?: Date
    updatedAt?:Date
}
export type HChatDocument = HydratedDocument<IChat>

const messageSchema = new Schema<IMessage>({
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required:true
    },
    content: {
        type: String,
        minLength: 2,
        maxLength: 500000,
        required:true
    }
},{timestamps:true})
const chatSchema = new Schema<IChat>({

    participants: [{
        type: Types.ObjectId,
        ref: 'User',
        required:true
    }]
    , createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    group: {
        type:String
    },
    group_image: {
        type:String
    },
    roomId: {
        type: String,
        required: function () {
            return this.roomId
        }, 
    },
    messages:[messageSchema]

}, {
    timestamps: true
})

export const ChatModel = models.Chat || model<IChat>('Chat',chatSchema)