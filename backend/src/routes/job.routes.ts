import { Router } from "express";
import {
    applyJobController,
    getApplicantResumeController,
    createJobController,
    deleteJobController,
    getAllJobsController,
    getBookmarkedJobsController,
    getMyApplicationsController,
    getFeaturedJobs,
    getJobFilterOptions,
    getJobSuggestions,
    getJobByIdController,
    getRecruiterJobsController,
    getTopCandidatesController,
    inviteCandidateController,
    getRecruiterJobForEdit,
    toggleBookmarkController,
    updateApplicationStatusController,
    updateJobController,
} from "../controllers/job.controller";
import { generateCoverLetterController } from "../controllers/coverLetter.controller";
import authecticationMiddleware from "../middlewares/authentication.middleware";
import optionalAuthentication from "../middlewares/optionalAuthentication";
import setAuthorization from "../middlewares/setAuthorization.middleware";
const jobRouter = Router();

jobRouter.post(
    "/create",
    setAuthorization,
    authecticationMiddleware,
    createJobController
);
jobRouter.get(
    "/get-all-jobs",
    optionalAuthentication,
    getAllJobsController
);

jobRouter.get(
    "/get-job/:id",
    optionalAuthentication,
    getJobByIdController
);

jobRouter.get("/manage/:id", setAuthorization, authecticationMiddleware, getRecruiterJobForEdit);
jobRouter.get("/get-featured", optionalAuthentication, getFeaturedJobs);
jobRouter.get("/filter-options", getJobFilterOptions);
jobRouter.get("/suggestions", getJobSuggestions);
jobRouter.get("/recruiter/:recruiterId", setAuthorization, authecticationMiddleware, getRecruiterJobsController);
jobRouter.get("/:jobId/top-candidates", setAuthorization, authecticationMiddleware, getTopCandidatesController);
jobRouter.post("/:jobId/invite/:candidateId", setAuthorization, authecticationMiddleware, inviteCandidateController);
jobRouter.get("/my-applications", setAuthorization, authecticationMiddleware, getMyApplicationsController);
jobRouter.post("/:jobId/cover-letter", setAuthorization, authecticationMiddleware, generateCoverLetterController);
jobRouter.get("/:jobId/applicants/:applicationId/resume", setAuthorization, authecticationMiddleware, getApplicantResumeController);
jobRouter.patch(
    "/:jobId/applicants/:applicationId/status",
    setAuthorization,
    authecticationMiddleware,
    updateApplicationStatusController
);
jobRouter.patch(
    "/update/:id",
    setAuthorization,
    authecticationMiddleware,
    updateJobController
);
jobRouter.delete(
    "/delete/:id",
    setAuthorization,
    authecticationMiddleware,
    deleteJobController
);

jobRouter.post(
    "/bookmark/:jobId",
    setAuthorization,
    authecticationMiddleware,
    toggleBookmarkController
);
jobRouter.get(
    "/bookmarks",
    setAuthorization,
    authecticationMiddleware,
    getBookmarkedJobsController
);
jobRouter.post(
    "/apply/:jobId",
    setAuthorization,
    authecticationMiddleware,
    applyJobController
);

export default jobRouter;