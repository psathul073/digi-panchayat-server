import express, { json } from 'express';
import admin from '../Config/firebase.js';

const router = express.Router();
const db = admin.firestore();

// Fetch all logs ✅
router.get('/get', async (req, res) => {

    try {

        const { limit, startAfter } = req.query;

        let logsQuery = db.collection('logs').orderBy('createdAt', 'desc').limit(Number(limit));

        if (startAfter) {
            const timestamp = admin.firestore.Timestamp.fromMillis(Number(startAfter));
            logsQuery = logsQuery.startAfter(timestamp); // startAfter last createdAt.
        };

        // Get all logs...
        const logsSnap = await logsQuery.get();

        const logs = logsSnap.docs.map((log) => ({
            id: log.id,
            ...log.data(),
        }));

        // last service "createdAt" to use in the next page
        const last = logsSnap.docs[logsSnap.docs.length - 1];
        const nextCursor = last?.data().createdAt.toMillis() || null; // Use timestamp for browse.

        return res.status(200).json({ logs, nextCursor });

    } catch (error) {
        console.error("Fetch logs Error:", error);
        res.status(500).json({ type: false, message: "Server error" })
    }
});



export default router;