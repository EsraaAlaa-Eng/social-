import { Server } from "socket.io";
import { IAuthSocket } from "../gateway";
import {z} from 'zod'
import { createChattingGroup, getChat, getChattingGroup } from "./chat.validation";

export interface IMainDto {
   
    socket: IAuthSocket
    callback?: any
    io?:Server
}
export interface ISayHiDto extends IMainDto {
    message: string,
   
}

export interface ISendMessageDto extends IMainDto {
    content: string,
    sendTo:string

}
export interface IJoinRoomDto extends IMainDto {
    roomId: string,
    

}

export interface ISendGroupMessageDto extends IMainDto {
    groupId: string,
    content:string
    

}



export type IGetChatParamsInputsDto = z.infer<typeof getChat.params> 
export type IGetChatQueryInputsDto = z.infer<typeof getChat.query>
export type IGetChattingGroupParamsInputsDto = z.infer<typeof getChattingGroup.params>

export type ICreateChatGroupBodyInputsDto = z.infer<typeof createChattingGroup.body>
export type  IGetChattingGroupQueryInputsDto = IGetChatParamsInputsDto


