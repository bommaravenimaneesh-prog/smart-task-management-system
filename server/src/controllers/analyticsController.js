import { getAnalyticsOverview } from '../services/analyticsService.js';
import asyncHandler from '../utils/asyncHandler.js';

export const overview = asyncHandler(async (req, res) => {
  const analytics = await getAnalyticsOverview(req.validatedQuery, req.user._id);

  res.status(200).json({
    status: 'success',
    data: analytics,
  });
});
