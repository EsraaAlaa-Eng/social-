import { Model } from "mongoose";
import { DatabaseRepository } from "./database.repository";
import { IFriendRequest as TDocument } from "../models";


export class FriendRequestRepository extends DatabaseRepository<TDocument>{

    constructor(protected readonly model:Model<TDocument>) {
        super(model)
     }
    

}