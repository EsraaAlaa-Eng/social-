import { z } from "zod";
import { generalFields } from "../../middleware/validation.middleware";
import { fileValidation } from "../../utils/multer/cloud.multer";
import { likeEnum } from "../../DB/models";

export const createComment = {
    params: z.strictObject({
        postId:generalFields.id
    }),
    body: z
    .strictObject({
        content: z.string().min(2).max(500000).optional(),
        attachments: z
        .array(generalFields.file(fileValidation.image))
        .max(2)
        .optional(),
        tags: z.array(generalFields.id).max(10).optional(),
        likes: z.array(generalFields.id).max(10).optional(),

    })
    .superRefine((data, ctx) => {
        if (!data.attachments?.length && !data.content) {
        ctx.addIssue({
            code: "custom",
            path: ["content"],
            message: "sorry we cannot make post without content and attachment",
        });
    }

        if (
        data.tags?.length &&
        data.tags.length !== [...new Set(data.tags)].length
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["tags"],
            message: "Duplicated tagged users",
        });
    }
    }),
};


export const replyOnComment = {
    params: createComment.params.extend({
        commentId:generalFields.id
    }),
    body:createComment.body
}

export const likeComment = {
    params: z.strictObject({
        commentId: generalFields.id,
        postId:generalFields.id
    }),
    query: z.strictObject({
        action:z.enum(likeEnum).default(likeEnum.like)
    })
}

export const allPosts = {
    query: z.strictObject({
        page: z.string().optional(),
        size:z.string().optional()
    })
}

export const getCommentById = {
    params: z.strictObject({
        Id: generalFields.id,
        postId:generalFields.id
    })
}

