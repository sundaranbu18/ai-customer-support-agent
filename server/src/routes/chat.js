import { Router } from "express";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { requireAuth } from "../middleware/auth.js";
import { chatLimiter } from "../middleware/rateLimit.js";
import { HttpError } from "../middleware/errorHandler.js";
import { generateReply } from "../services/ai.js";
import config from "../config/index.js";

const router = Router();
router.use(requireAuth);

const MAX_MESSAGE_LENGTH = 4000;

// Finds a conversation only if it belongs to the logged-in user.
async function findOwnConversation(userId, conversationId) {
  if (!mongoose.isValidObjectId(conversationId))
    throw new HttpError(404, "Conversation not found");
  const convo = await Conversation.findOne({ _id: conversationId, userId });
  if (!convo) throw new HttpError(404, "Conversation not found");
  return convo;
}

function makeTitle(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 50 ? `${clean.slice(0, 50)}…` : clean;
}

/**
 * POST /chat/send
 * body: { message: string, conversationId?: string }
 * -> { conversationId, conversation, userMessage, reply }
 */
router.post("/send", chatLimiter, async (req, res, next) => {
  try {
    const text = typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (!text) throw new HttpError(400, "Message cannot be empty");
    if (text.length > MAX_MESSAGE_LENGTH)
      throw new HttpError(400, `Message is too long (max ${MAX_MESSAGE_LENGTH} characters)`);

    const { userId } = req;
    const convo = req.body.conversationId
      ? await findOwnConversation(userId, req.body.conversationId)
      : await Conversation.create({ userId, title: makeTitle(text) });

    const userMessage = await Message.create({
      conversationId: convo._id,
      userId,
      role: "user",
      content: text,
    });

    // Recent context for the model (excluding failed assistant replies)
    const recent = await Message.find({ conversationId: convo._id, error: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(config.historyContextMessages)
      .lean();
    const history = recent.reverse().map((m) => ({ role: m.role, content: m.content }));

    let reply;
    try {
      const ai = await generateReply(history);
      reply = await Message.create({
        conversationId: convo._id,
        userId,
        role: "assistant",
        content: ai.content,
        model: ai.model,
      });
    } catch (err) {
      console.error(err.message);
      reply = await Message.create({
        conversationId: convo._id,
        userId,
        role: "assistant",
        content:
          "Sorry, I'm having trouble reaching our AI service right now. Please try again in a moment.",
        error: true,
      });
    }

    convo.updatedAt = new Date();
    await convo.save();

    res.status(201).json({
      conversationId: convo._id,
      conversation: convo,
      userMessage,
      reply,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /chat/history                     -> { conversations: [...] }   (list, newest first)
 * GET /chat/history?conversationId=<id> -> { conversation, messages: [...] }
 */
router.get("/history", async (req, res, next) => {
  try {
    const { userId } = req;
    const { conversationId } = req.query;

    if (conversationId) {
      const conversation = await findOwnConversation(userId, conversationId);
      const messages = await Message.find({ conversationId: conversation._id, userId })
        .sort({ createdAt: 1 })
        .lean();
      return res.json({ conversation, messages });
    }

    const conversations = await Conversation.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

// DELETE /chat/history/:id -> delete one of the user's conversations
router.delete("/history/:id", async (req, res, next) => {
  try {
    const convo = await findOwnConversation(req.userId, req.params.id);
    await Message.deleteMany({ conversationId: convo._id, userId: req.userId });
    await convo.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
