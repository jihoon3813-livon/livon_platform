import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("instagram care intake", { minutes: 5 }, internal.instagramLeads.sync, {});
export default crons;
