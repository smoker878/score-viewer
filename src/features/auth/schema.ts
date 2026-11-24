import { z } from "zod";

export const signInSchema = z.object({
    username: z.string().trim().min(3, "請輸入至少 3 個字元的帳號").max(30),
    password: z.string().min(1, "請輸入密碼").max(128, "密碼最多 128 個字元"),
});
