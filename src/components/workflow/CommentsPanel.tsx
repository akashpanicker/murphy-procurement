import { useCallback, useEffect, useState, useRef } from "react";
import { Send } from "lucide-react";
import { workflowService } from "../../services/workflowService";
import { useAuth } from "../../hooks/useAuth";
import { getInitials } from "../../utils/helpers";
import { UserRole } from "../../types/auth";
import type { RequestComment } from "../../types/workflow";

interface CommentsPanelProps {
  workflowId: number;
  workflowOwnerId?: number;
  workflowOwnerName?: string;
}

export function CommentsPanel({ workflowId, workflowOwnerId, workflowOwnerName }: CommentsPanelProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<RequestComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [sending, setSending] = useState(false);
  const [visibleTo, setVisibleTo] = useState<string>("all");
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mentionableUsers, setMentionableUsers] = useState<Array<{ id: number; name: string }>>([]);
  const [mentionedIds, setMentionedIds] = useState<Set<number>>(new Set());
  const [showMentionPopup, setShowMentionPopup] = useState(false);
  const [mentionSearch, setMentionSearch] = useState("");
  const [mentionStartPos, setMentionStartPos] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const userRoles = user?.roles?.length ? user.roles : user?.role ? [user.role] : [];
  const isAdmin = userRoles.includes(UserRole.ADMIN) || userRoles.some((r) =>
    ["CONTRACTS", "BUYER", "REQUESTER_APPROVER", "VENDOR", "COST_CONTROLLER", "GOVERNANCE"].includes(r)
  );

  const fetchComments = useCallback(async () => {
    try {
      const data = await workflowService.getComments(workflowId);
      // Handle both old (array) and new (CommentsWithMeta) response format
      if (Array.isArray(data)) {
        setComments(data);
      } else if (data && typeof data === "object" && "comments" in data) {
        setComments((data as { comments: RequestComment[] }).comments);
      }
      // Mark as read when opening comments
      workflowService.markCommentsRead(workflowId).catch(() => {});
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [workflowId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  useEffect(() => {
    const visibility = isAdmin ? visibleTo : "requester";
    workflowService.getMentionableUsers(visibility === "all" ? "all" : visibility === "internal" ? "internal" : "requester")
      .then(setMentionableUsers)
      .catch(() => setMentionableUsers([]));
    setMentionedIds(new Set());
  }, [visibleTo, isAdmin]);

  const filteredMentions = showMentionPopup
    ? mentionableUsers.filter(u => u.name.toLowerCase().includes(mentionSearch))
    : [];

  useEffect(() => {
    if (showMentionPopup && filteredMentions.length === 0) setShowMentionPopup(false);
  }, [showMentionPopup, filteredMentions.length]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setNewComment(val);
    const pos = e.target.selectionStart ?? val.length;

    const textBeforeCursor = val.slice(0, pos);
    const atIdx = textBeforeCursor.lastIndexOf("@");
    if (atIdx >= 0) {
      const textBetween = textBeforeCursor.slice(atIdx + 1);
      if (!/\n/.test(textBetween)) {
        setMentionSearch(textBetween.toLowerCase());
        setMentionStartPos(atIdx);
        setShowMentionPopup(true);
        setSelectedIdx(0);
        return;
      }
    }
    setShowMentionPopup(false);
  };

  const insertMention = (u: { id: number; name: string }) => {
    const before = newComment.slice(0, mentionStartPos);
    const after = newComment.slice(mentionStartPos + 1 + mentionSearch.length);
    const mentionText = `@${u.name} `;
    setNewComment(before + mentionText + after);
    setMentionedIds(prev => new Set(prev).add(u.id));
    setShowMentionPopup(false);
    textareaRef.current?.focus();
  };

  const handleSend = async () => {
    if (!newComment.trim() || sending) return;
    setSending(true);
    try {
      let visibleToValue: string | null = null;
      if (visibleTo === "internal") {
        visibleToValue = "INTERNAL";
      } else if (visibleTo === "requester" && workflowOwnerId) {
        visibleToValue = String(workflowOwnerId);
      }
      await workflowService.addComment(workflowId, newComment.trim(), visibleToValue, Array.from(mentionedIds));
      setNewComment("");
      setMentionedIds(new Set());
      fetchComments();
    } catch (err) {
      console.error("Failed to send comment:", err);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (showMentionPopup && filteredMentions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx(i => (i + 1) % filteredMentions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx(i => (i - 1 + filteredMentions.length) % filteredMentions.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        insertMention(filteredMentions[selectedIdx]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setShowMentionPopup(false);
      }
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  };

  const getVisibilityBadge = (c: RequestComment) => {
    if (!c.visible_to) return null;
    if (c.visible_to === "INTERNAL") {
      return (
        <span className="ml-1 inline-flex rounded px-1.5 py-0.5 text-[9px] font-medium bg-orange-100 text-orange-700">
          Internal
        </span>
      );
    }
    return (
      <span className="ml-1 inline-flex rounded px-1.5 py-0.5 text-[9px] font-medium bg-purple-100 text-purple-700">
        Private
      </span>
    );
  };

  const renderComment = (text: string, isOwn: boolean) => {
    const parts = text.split(/(@[\w.]+(?:\s[\w.]+)?)/g);
    return (
      <p className="text-sm whitespace-pre-wrap">
        {parts.map((part, i) =>
          part.startsWith("@") ? (
            <span key={i} className={`font-semibold ${isOwn ? "text-blue-200" : "text-blue-600"}`}>{part}</span>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </p>
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* Comments list */}
      <div className="flex-1 overflow-y-auto space-y-3 p-4">
        {loading ? (
          <p className="text-sm text-gray-500 text-center py-8">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8 italic">
            No comments yet. Start the conversation.
          </p>
        ) : (
          comments.map((c) => {
            const isOwn = c.user_id === user?.id;
            return (
              <div
                key={c.id}
                className={`flex gap-2 ${isOwn ? "flex-row-reverse" : ""}`}
              >
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-medium text-white">
                  {getInitials(c.user_name)}
                </div>
                <div
                  className={`max-w-[75%] rounded-lg px-3 py-2 ${
                    isOwn
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-900"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className={`text-xs font-medium ${isOwn ? "text-blue-100" : "text-gray-600"}`}>
                      {c.user_name}
                    </span>
                    <span className={`text-[10px] ${isOwn ? "text-blue-200" : "text-gray-400"}`}>
                      {formatTime(c.created_at)}
                    </span>
                    {getVisibilityBadge(c)}
                  </div>
                  {renderComment(c.comment, isOwn)}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-3">
        <div className="relative flex gap-2">
          {isAdmin && (
            <select
              value={visibleTo}
              onChange={(e) => setVisibleTo(e.target.value)}
              className="w-[30%] flex-shrink-0 rounded-lg border border-gray-300 px-2 py-2 text-xs text-gray-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Visible to All</option>
              <option value="internal">Internal (Admin/Manager)</option>
              {workflowOwnerId && (
                <option value="requester">
                  Requester{workflowOwnerName ? ` (${workflowOwnerName})` : ""}
                </option>
              )}
            </select>
          )}
          {showMentionPopup && filteredMentions.length > 0 && (
            <div className="absolute bottom-full left-0 mb-1 w-64 max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg z-50">
              {filteredMentions.map((u, idx) => (
                <button
                  key={u.id}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-blue-50 ${
                    idx === selectedIdx ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700"
                  }`}
                  onMouseDown={(e) => { e.preventDefault(); insertMention(u); }}
                >
                  @{u.name}
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={textareaRef}
            value={newComment}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Type a comment... Use @ to mention users"
            rows={1}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none resize-none"
          />
          <button
            onClick={handleSend}
            disabled={sending || !newComment.trim()}
            className="flex items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
