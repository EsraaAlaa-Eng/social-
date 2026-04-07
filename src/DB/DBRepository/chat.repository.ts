import { HydratedDocument, Model, PopulateOptions, ProjectionType, QueryOptions, RootFilterQuery } from "mongoose";
import { DatabaseRepository, Lean } from "./database.repository";
import { IChat as TDocument } from "../models";


export class ChatRepository extends DatabaseRepository<TDocument>{

    constructor(protected readonly model:Model<TDocument>) {
        super(model)
    }
async findOneChat({
  filter,
  select = {},
  page = 1,
  size = 5,
  options,
}: {
  filter?: RootFilterQuery<TDocument>;
  select?: ProjectionType<TDocument> | null;
  options?: QueryOptions<TDocument> | null;
  page?: number | undefined;
size?: number | undefined;
}): Promise<Lean<TDocument> | HydratedDocument<TDocument> | null> {
  page = Math.floor(!page || page < 1 ? 1 : page);
  size = Math.floor(size < 1 || !size ? 5 : size);

 
  const doc = this.model.findOne(filter, {
    
    messages: { $slice: [-(page * size), size] }, // ✅ fixed slice too
  }).select(select || "");

  if (options?.populate) {
    doc.populate(options.populate as PopulateOptions[]);
  }

  if (options?.lean) {
    doc.lean(options.lean);
  }


  return await doc.exec();
}

}