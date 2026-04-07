import { z } from "zod";
import { allowCommentsEnum, likeEnum, postPrivacyEnum } from "../../DB/models";
import { generalFields } from "../../middleware/validation.middleware";
import { fileValidation } from "../../utils/multer/cloud.multer";

export const createPost = {
    body: z
    .strictObject({
        content: z.string().min(2).max(500000).optional(),
        attachments: z
        .array(generalFields.file(fileValidation.image))
        .max(2)
        .optional(),
        postPrivacy: z.enum(postPrivacyEnum).default(postPrivacyEnum.public),
        allowComment: z.enum(allowCommentsEnum).default(allowCommentsEnum.allow),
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


export const updatePost = {
    params: z.strictObject({
        postId:generalFields.id 
    }),
    body: z.strictObject({
        content: z.string().min(2).max(50000).optional(),
        allowComment: z.enum(allowCommentsEnum).optional(),
        postPrivacy: z.enum(postPrivacyEnum).optional(),
        attachment:generalFields.file(fileValidation.image),
        removedAttachments:z.array(z.string()).max(2).optional(),
        tags: z.array(generalFields.id).max(10).optional(),
        removedTags: z.array(generalFields.id).max(10).optional()

    }).superRefine((data , ctx) => {
        if (!Object.values(data)?.length) {
            ctx.addIssue({
                code: 'custom',
                message:'all fields are empty'
            })
        }
        if (data.tags?.length && data.tags?.length !== [... new Set(data.tags)].length) {
            ctx.addIssue({
                code: 'custom',
                path: ['tags'],
                message:'some of tagged users are duplicated '
            })
        }
            if (data.removedTags?.length && data.removedTags?.length !== [... new Set(data.removedTags)].length) {
            ctx.addIssue({
                code: 'custom',
                path: ['removedTags'],
                message:'some of removedTags users are duplicated '
            })
        }
    })
}

export const likePost = {
    params: z.strictObject({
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

export const freezePost = {
    params: z.object({
        userId: generalFields.id.optional(),
        postId:generalFields.id
    }
    )
}
export const restorePost = {
    params: z.strictObject({
        userId: generalFields.id.optional(),
        postId:generalFields.id
    }
    )
}

export const hardDeletePost = {
    params: z.strictObject({
        postId:generalFields.id
    }
)}

export const getPostById = {
    params: z.strictObject({
        postId:generalFields.id
    }
)}