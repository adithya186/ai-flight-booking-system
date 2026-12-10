import { asyncHandler } from '../utils/asyncHandler.js';
import {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserPreferences,
} from '../services/authService.js';

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body);
  res.status(201).json({
    success: true,
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await getUserProfile(req.user._id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const user = await updateUserPreferences(req.user._id, req.body);
  res.status(200).json({
    success: true,
    data: { user },
  });
});
