import AppError from '../utils/AppError.js';

/**
 * Resolves a user's effective role within a specific project.
 * Returns 'owner', 'manager', 'member', 'viewer', or null if not a member.
 */
export function getProjectRole(project, userId) {
  const idStr = userId.toString();
  const ownerId = project.owner?._id
    ? project.owner._id.toString()
    : project.owner.toString();

  if (ownerId === idStr) {
    return 'owner';
  }

  const membership = project.members.find((member) => {
    const memberId = member.user?._id
      ? member.user._id.toString()
      : member.user.toString();
    return memberId === idStr;
  });

  return membership ? membership.role : null;
}

/**
 * Returns true if the given user belongs to the project (owner or member).
 */
export function isProjectMember(project, userId) {
  return getProjectRole(project, userId) !== null;
}

/**
 * Verifies the user belongs to the project and holds one of the allowed project roles.
 */
export function assertProjectRole(project, userId, allowedRoles) {
  const role = getProjectRole(project, userId);

  if (!role) {
    throw new AppError(
      'Access denied. You do not have access to this project.',
      403
    );
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    throw new AppError(
      'Access denied. Your project role does not permit this action.',
      403
    );
  }

  return role;
}
