import { HChatDocument } from "../../DB/models"
import { HdUserDocument } from "../../DB/models/user.model"

export interface IProfilePictureResponse{
        url:string
}

export interface IUserResponse {
  user: Partial<HdUserDocument>
  groups: Partial<HChatDocument>[]
}