import { z } from 'zod'
import { logoutEnum } from '../../utils/security/token.security'
import { generalFields } from '../../middleware/validation.middleware';
import { Role } from '../../DB/models';

export const logout = {
    body: z.strictObject({
        flag:z.enum(logoutEnum).default(logoutEnum.only)
    })
}


export const freezeAccount = {
    params: z.object({
        userId: generalFields.id.optional()
    }
    )
}
export const blockUsers = {
    params: z.object({
        userId: generalFields.id.optional()
    }
    )
}
export const restoreAccount = {
    params: z.object({
        userId: generalFields.id
    }
    )
}

export const hardDeleteAccount = {
    params: z.strictObject({
        userId: generalFields.id
    }
    )
}
export const sendFriendRequest = {
    params: z.strictObject({
        userId: generalFields.id
    }
    )
}
export const acceptFriendRequest = {
    params: z.strictObject({
        userId: generalFields.id
    }
    )
}
export const rejectFriendRequest = {
    params: z.strictObject({
        userId: generalFields.id
    }
    )
}

export const changeRole = {
    params: z.strictObject({
        userId: generalFields.id
    }
    ),
    body: z.strictObject({
        role:z.enum(Role)
    })
}
