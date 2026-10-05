import express from "express";

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get("/", (_req, res) => {
    res.json({
        service: "ChronOS",
        message: "Job Scheduler API",
    });
});

app.listen(PORT, () => {
    console.log(`ChronOS backend running on port ${PORT}`);
});