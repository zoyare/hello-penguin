// DeepSeek 聊天：仅主人 Cookie 或同步密钥可调用，访客不消耗额度。
import { handleChat } from "../../lib/pet-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = handleChat;
