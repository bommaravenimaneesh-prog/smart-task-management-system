import { getProjectActivity } from '../services/activityService.js';
import {
  addProjectMember,
  changeProjectMemberRole,
  createProject,
  deleteProject,
  getProjectById,
  listUserProjects,
  removeProjectMember,
  updateProject,
} from '../services/projectService.js';
import asyncHandler from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const project = await createProject(req.body, req.user._id);

  res.status(201).json({
    status: 'success',
    data: { project },
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await listUserProjects(req.user._id, req.validatedQuery);

  res.status(200).json({
    status: 'success',
    data: result,
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const result = await getProjectById(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    data: result,
  });
});

export const update = asyncHandler(async (req, res) => {
  const project = await updateProject(req.params.id, req.body, req.user._id);

  res.status(200).json({
    status: 'success',
    data: { project },
  });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteProject(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    message: 'Project deleted successfully.',
  });
});

export const addMember = asyncHandler(async (req, res) => {
  const project = await addProjectMember(req.params.id, req.body, req.user._id);

  res.status(200).json({
    status: 'success',
    data: { project },
  });
});

export const removeMember = asyncHandler(async (req, res) => {
  const project = await removeProjectMember(
    req.params.id,
    req.params.memberId,
    req.user._id
  );

  res.status(200).json({
    status: 'success',
    data: { project },
  });
});

export const updateMemberRole = asyncHandler(async (req, res) => {
  const project = await changeProjectMemberRole(
    req.params.id,
    req.params.memberId,
    req.body.role,
    req.user._id
  );

  res.status(200).json({
    status: 'success',
    data: { project },
  });
});

export const listActivity = asyncHandler(async (req, res) => {
  const result = await getProjectActivity(
    req.params.id,
    req.user._id,
    req.validatedQuery
  );

  res.status(200).json({
    status: 'success',
    data: result,
  });
});
