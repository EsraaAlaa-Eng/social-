import {z} from'zod'
import { getCommentById } from './comment.validation'

export type IGetCommentByIdInputDto = z.infer<typeof getCommentById.params>