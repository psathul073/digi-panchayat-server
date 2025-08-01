import express, { json } from 'express';
import admin from '../Config/firebase.js';

const router = express.Router();
const db = admin.firestore();

// For admin dashboard.
router.get('/admin', async (rq, res) => {
    try {
        // Service ref.
        const serviceRef = await db.collection('service').get();
        const serviceSnap = serviceRef.docs;
        // Users ref.
        const usersRef = await db.collection('users').get();
        const usersSnap = usersRef.docs;
        // Requests ref.
        const requestsRef = await db.collection('requests').get();
        const requestsSnap = requestsRef.docs;

        const status = {
            role: "user",
            totalUsers: usersSnap.length,
            totalServices: serviceSnap.length,
            totalRequests: requestsSnap.length,
        };

        return res.status(200).json(status);

    } catch (error) {
        console.error(" Admin status Error:", error);
        res.status(500).json({ type: false, message: "Server error" });
    }

});

// For staff dashboard.
router.get('/staff', async (req, res) => {
    try {

        // Requests ref.
        const requestsRef = db.collection('requests');
        const pendingSnap = (await requestsRef.where('status', '==', 'Pending').get()).docs;
        const approvedSnap = (await requestsRef.where('status', '==', 'Approved').get()).docs;
        const rejectedSnap = (await requestsRef.where('status', '==', 'Rejected').get()).docs;

        const status = {
            pendingRequests: pendingSnap.length,
            approvedRequests: approvedSnap.length,
            rejectedRequests: rejectedSnap.length,
        };

        res.status(200).json({ type: true, status });

    } catch (error) {
        console.log("Staff status Error.", error);
        res.status(500).json({ type: false, message: "Server Error!" });
    }
});

// For user dashboard.
router.get('/user', async (req, res) => {
    try {
        const uid = req.user.uid;

        // Requests ref.
        let requestsRef = db.collection('requests').where('userId', '==', uid);
        const reqSnapshot = await requestsRef.get();
        // Count total requests.
        const totalReq = reqSnapshot.docs.length;
        // Filter by status.
        const requests = reqSnapshot.docs.map(doc => doc.data());
        const totalPending = requests.filter(r => r.status === 'Pending').length;
        const totalApproved = requests.filter(r => r.status === 'Approved').length;
        const totalRejected = requests.filter(r => r.status === 'Rejected').length;

        const status = {
            totalRequests: totalReq,
            totalPending,
            totalApproved,
            totalRejected,
        };

        return res.status(200).json(status);

    } catch (error) {
        console.error(" User status Error:", error);
        res.status(500).json({ type: false, message: "Server error" });
    }

});


export default router