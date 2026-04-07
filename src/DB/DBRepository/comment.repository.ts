import { Model } from "mongoose";
import { DatabaseRepository } from "./database.repository";
import { IComment as TDocument } from "../models";


export class CommentRepository extends DatabaseRepository<TDocument>{

    constructor(protected readonly model:Model<TDocument>) {
        super(model)
     }
    

}