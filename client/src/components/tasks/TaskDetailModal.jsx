import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  addTaskComment,
  deleteComment,
  listTaskComments,
  updateComment,
} from '../../services/commentService';
import { getProjectById } from '../../services/projectService';
import {
  assignTask,
  deleteTask,
  getTaskById,
  updateTaskPriority,
  updateTaskStatus,
} from '../../services/taskService';
import { formatDeadline, PRIORITY_META, TASK_STATUS_META } from '../../utils/taskStyles';
import Badge from '../common/Badge';
import ErrorBanner from '../common/ErrorBanner';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';

/**
 * Detailed Task inspection modal featuring workflow quick-actions and real comment threads.
 */
function TaskDetailModal({
  taskId,
  projectRole: initialProjectRole = null,
  projectMembers: initialMembers = null,
  onClose,
  onUpdated,
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [projectRole, setProjectRole] = useState(initialProjectRole);
  const [members, setMembers] = useState(initialMembers || []);
  const [projectOwnerId, setProjectOwnerId] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingContent, setEditingContent] = useState('');
  const [deletingTask, setDeletingTask] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    setError(null);
    try {
      const [taskData, commentsData] = await Promise.all([
        getTaskById(taskId),
        listTaskComments(taskId, { limit: 50 }),
      ]);
      setTask(taskData);
      setComments(commentsData.comments || []);

      const parentProjectId = taskData.project?._id || taskData.project;
      if (parentProjectId) {
        const projRes = await getProjectById(parentProjectId);
        setProjectRole(projRes.projectRole);
        setMembers(projRes.project.members || []);
        setProjectOwnerId(projRes.project.owner?._id || projRes.project.owner);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (taskId) {
      loadDetails();
    } else {
      setTask(null);
      setComments([]);
      setNewComment('');
      setEditingCommentId(null);
    }
  }, [taskId, loadDetails]);

  const isOwnerOrManager = projectRole === 'owner' || projectRole === 'manager';
  const canModifyTask =
    isOwnerOrManager ||
    (projectRole === 'member' &&
      (task?.assignee?._id === user?._id || task?.createdBy?._id === user?._id));
  const canAddComment = projectRole && projectRole !== 'viewer';

  const handleStatusChange = async (nextStatus) => {
    try {
      const updated = await updateTaskStatus(task._id, nextStatus);
      setTask(updated);
      toast.success('Task status updated.');
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePriorityChange = async (nextPriority) => {
    try {
      const updated = await updateTaskPriority(task._id, nextPriority);
      setTask(updated);
      toast.success('Task priority updated.');
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAssigneeChange = async (nextAssignee) => {
    try {
      const updated = await assignTask(task._id, nextAssignee || null);
      setTask(updated);
      toast.success('Task assignment updated.');
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteTask = async () => {
    if (deletingTask) return;
    setDeletingTask(true);
    try {
      await deleteTask(task._id);
      toast.success('Task deleted.');
      onUpdated?.();
      onClose();
    } catch (err) {
      toast.error(err.message);
      setDeletingTask(false);
    }
  };

  const handleAddComment = async (event) => {
    event.preventDefault();
    if (!newComment.trim() || postingComment) return;

    setPostingComment(true);
    try {
      const created = await addTaskComment(task._id, newComment.trim());
      setComments((prev) => [...prev, created]);
      setNewComment('');
      toast.success('Comment posted.');
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPostingComment(false);
    }
  };

  const handleSaveCommentEdit = async (commentId) => {
    if (!editingContent.trim()) return;
    try {
      const updated = await updateComment(commentId, editingContent.trim());
      setComments((prev) => prev.map((c) => (c._id === commentId ? updated : c)));
      setEditingCommentId(null);
      toast.success('Comment updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      toast.success('Comment deleted.');
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Modal
      isOpen={Boolean(taskId)}
      onClose={onClose}
      title={task?.title || 'Task Details'}
      subtitle={task?.project?.name ? `Project: ${task.project.name}` : undefined}
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <Spinner label="Loading task & comments..." />
      ) : error ? (
        <ErrorBanner error={error} />
      ) : task ? (
        <div className="space-y-6">
          {/* Status / Priority / Overdue */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                label={(TASK_STATUS_META[task.status] || TASK_STATUS_META.todo).label}
                className={(TASK_STATUS_META[task.status] || TASK_STATUS_META.todo).badgeClass}
              />
              <Badge
                label={(PRIORITY_META[task.priority] || PRIORITY_META.medium).label}
                className={(PRIORITY_META[task.priority] || PRIORITY_META.medium).badgeClass}
              />
              {task.isOverdue && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                  <AlertTriangle className="h-3 w-3" />
                  Overdue
                </span>
              )}
            </div>

            {isOwnerOrManager && (
              <button
                type="button"
                disabled={deletingTask}
                onClick={handleDeleteTask}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Task
              </button>
            )}
          </div>

          {task.description && (
            <p className="rounded-lg bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
              {task.description}
            </p>
          )}

          {/* Quick Controls */}
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div>
              <label htmlFor="detail-status" className="block text-[11px] font-semibold uppercase text-slate-500">
                Status
              </label>
              <select
                id="detail-status"
                disabled={!canModifyTask}
                value={task.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 disabled:opacity-60"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div>
              <label htmlFor="detail-priority" className="block text-[11px] font-semibold uppercase text-slate-500">
                Priority
              </label>
              <select
                id="detail-priority"
                disabled={!canModifyTask}
                value={task.priority}
                onChange={(e) => handlePriorityChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 disabled:opacity-60"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>

            <div>
              <label htmlFor="detail-assignee" className="block text-[11px] font-semibold uppercase text-slate-500">
                Assignee
              </label>
              <select
                id="detail-assignee"
                disabled={!isOwnerOrManager}
                value={task.assignee?._id || ''}
                onChange={(e) => handleAssigneeChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 disabled:opacity-60"
              >
                <option value="">Unassigned</option>
                {members.map((member) => {
                  const memberUser = member.user || {};
                  const memberId = memberUser._id || member.user;
                  return (
                    <option key={memberId} value={memberId}>
                      {memberUser.name || memberUser.email}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Deadline: {formatDeadline(task.deadline)}
            </span>
            {task.createdBy?.name && (
              <span>Created by {task.createdBy.name}</span>
            )}
          </div>

          {/* Comments Thread */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Comments ({comments.length})
              </h3>
            </div>

            {comments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
                No comments yet. Start the collaboration thread below.
              </p>
            ) : (
              <ul className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
                {comments.map((comment) => {
                  const authorId = comment.author?._id || comment.author;
                  const isAuthor = authorId === user?._id;
                  const targetIsOwner = projectOwnerId && authorId === projectOwnerId;
                  const canDelete =
                    isAuthor ||
                    projectRole === 'owner' ||
                    (projectRole === 'manager' && !targetIsOwner);

                  return (
                    <li
                      key={comment._id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {comment.author?.name || 'Member'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(comment.createdAt).toLocaleString()}
                          </span>
                          {comment.isEdited && (
                            <span className="text-[10px] italic text-slate-400">
                              (edited)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {isAuthor && (
                            <button
                              type="button"
                              aria-label="Edit comment"
                              onClick={() => {
                                setEditingCommentId(comment._id);
                                setEditingContent(comment.content);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              aria-label="Delete comment"
                              onClick={() => handleDeleteComment(comment._id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {editingCommentId === comment._id ? (
                        <div className="mt-2 flex gap-2">
                          <input
                            type="text"
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveCommentEdit(comment._id)}
                            className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCommentId(null)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                          {comment.content}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {canAddComment && (
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment..."
                  aria-label="Write a comment"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={postingComment || !newComment.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {postingComment ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Post
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default TaskDetailModal;
