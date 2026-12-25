// 访客留言提交（公开）：限流 + 内容校验，留言待主人审核后显示。
import { handleSubmitMessage } from "../../lib/pet-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = handleSubmitMessage;
