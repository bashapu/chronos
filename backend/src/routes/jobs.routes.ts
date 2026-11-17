import { Router } from "express";
import { 
    createJobController,
    getJobController,
    cancelJobController,
    listJobsController,
    rescheduleJobController,
    getJobExecutionsController
 } from "../controllers/jobs.controller";

const router = Router();

router.post("/jobs", createJobController);
router.get("/jobs/:id", getJobController);
router.get("/jobs", listJobsController);
router.get("/jobs/:id/executions", getJobExecutionsController);
router.post("/jobs/:id/cancel", cancelJobController);
router.patch("/jobs/:id/schedule", rescheduleJobController);

export default router;