import express, { json } from 'express';
import admin from '../Config/firebase.js';
import multer from 'multer';
import cloudinary from '../Config/cloudinary.js';
import fs from 'fs';


const router = express.Router();
const db = admin.firestore();

// Multer setup for memory storage.
const fileUpload = multer({ dest: 'temp/files' });

// Submit service request ☑️
router.post('/submit', fileUpload.any(), async (req, res) => {

    try {
        const uid = req.user.uid;
        const { serviceId } = req.query;
        let newData = {
            ...req.body
        };

        // Username.
        const username = (await db.collection('users').doc(uid).get()).data().username;
        // Check user already requested.
        const requestsQuery = await db.collection('requests').where('userId', '==', uid).where('serviceId', '==', serviceId).get();

        // If no request.
        if (requestsQuery.empty) {

            // Cloudinary uploads...
            const uploadPromises = req.files.map(async (file) => {

                const result = await cloudinary.uploader.upload(file.path, { folder: "docFiles" });

                // Delete temp file.
                fs.unlinkSync(file.path);

                // Upload file data...
                return {
                    public_id: result.public_id,
                    url: result.secure_url,
                    fieldname: file.fieldname,
                };

            });

            try {
                const uploadedFiles = await Promise.all(uploadPromises);
                newData.files = uploadedFiles; // Add files array.

            } catch (error) {
                console.error("Cloudinary file upload error:", err);
            }


            // Upload data...
            const result = await db.collection('requests').add({
                userId: uid,
                citizen: username,
                serviceId: serviceId,
                formData: newData,
                status: "Pending",
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });

            const reqSnapshot = await result.get();
            const serviceTitle = reqSnapshot.data().formData.service;

            // Add logs...
            await db.collection('logs').add({
                action: "Apply Service",
                performedBy: {
                    uid: uid,
                    role: "user",
                    name: username,
                },
                details: {
                    serviceTitle: serviceTitle || '',
                    status: `Citizen ${username} applied for a ${serviceTitle} on ${new Date().toLocaleString('en-US', {
                        dateStyle: 'short',
                        timeStyle: 'short'
                    })}`
                },
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });


            return res.status(200).json({ type: true, message: "Request Submitted!" })
        } else {

            // Delete temp files.
            req.files.forEach(file => fs.unlinkSync(file.path));

            return res.status(200).json({ type: true, message: "Request Already Submitted!" })
        }

    } catch (error) {
        console.error("Submit request Error:", error);
        res.status(500).json({ type: false, message: "Server error" })
    }


});

// Fetch user all requests ☑️
router.get('/user-get-all', async (req, res) => {

    try {
        const uid = req.user.uid;
        const { limit, startAfter } = req.query;
        let requestsQuery = db.collection('requests').where('userId', '==', uid).orderBy('createdAt', 'desc').limit(Number(limit));

        // For new pages..
        if (startAfter) {
            const timestamp = admin.firestore.Timestamp.fromMillis(Number(startAfter));
            requestsQuery = requestsQuery.startAfter(timestamp);
        }

        const reqSnapshot = await requestsQuery.get();
        // All requests.
        const requests = reqSnapshot.docs.map((request) => ({
            id: request.id,
            ...request.data(),
        }));

        // last service "createdAt" to use in the next page
        const last = reqSnapshot.docs[reqSnapshot.docs.length - 1];
        const nextCursor = last?.data().createdAt?.toMillis() || null; // Use timestamp for browse.

        return res.status(200).json({ requests, nextCursor });

    } catch (error) {
        console.error("Fetch requests Error:", error);
        res.status(500).json({ type: false, message: "Server error" })
    }


});

// Fetch all users pending requests ☑️
router.get('/get-pending-all', async (req, res) => {

    try {
        const { limit, startAfter, searchTerm, sortOrder } = req.query;

        const serviceRef = db.collection('requests').where('status', '==', 'Pending');

        let query;

        if (searchTerm) {

            // Search by citizen name prefix, so order by citizen name.
            query = serviceRef.orderBy('citizen').startAt(searchTerm).endAt(searchTerm + '\uf8ff');

            if (startAfter) {
                query = query.startAfter(startAfter); // startAfter last citizen name.
            }

        } else {

            // No search, so sort by createdAt.
            query = serviceRef.orderBy('createdAt', sortOrder);

            if (startAfter) {
                const timestamp = admin.firestore.Timestamp.fromMillis(Number(startAfter));
                query = query.startAfter(timestamp); // startAfter last createdAt.
            }
        }

        query = query.limit(Number(limit));

        // Get all pending requests.
        const querySnapshot = await query.get();

        const pendingReq = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        }));


        // last pending requests "createdAt" to use in the next page.
        const last = querySnapshot.docs[querySnapshot.docs.length - 1];
        let nextCursor = null;

        if (last) {
            if (searchTerm) {
                nextCursor = last?.data().citizen || null; // Use citizen name for search.
            } else {
                nextCursor = last?.data().createdAt.toMillis() || null; // Use timestamp for browse.
            }
        }

        return res.status(200).json({ pendingReq, nextCursor });

    } catch (error) {
        console.error("Get All Pending Requests Error:", error);
        res.status(500).json({ type: false, message: "Server Error!" })
    }

});

// Fetch all users requests ☑️
router.get('/get-all', async (req, res) => {
    try {

        const { limit, startAfter, searchTerm } = req.query;

        const serviceRef = db.collection('requests');

        let query;

        if (searchTerm) {

            // Search by citizen name prefix, so order by citizen name.
            query = serviceRef.orderBy('citizen').startAt(searchTerm).endAt(searchTerm + '\uf8ff');

            if (startAfter) {
                query = query.startAfter(startAfter); // startAfter last citizen name.
            }

        } else {

            // No search, so sort by createdAt.
            query = serviceRef.orderBy('createdAt');

            if (startAfter) {
                const timestamp = admin.firestore.Timestamp.fromMillis(Number(startAfter));
                query = query.startAfter(timestamp); // startAfter last createdAt.
            }
        }

        query = query.limit(Number(limit));

        // Get all users requests.
        const querySnapshot = await query.get();

        const allUsersReq = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        }));


        // last users requests "createdAt" to use in the next page.
        const last = querySnapshot.docs[querySnapshot.docs.length - 1];
        let nextCursor = null;

        if (last) {
            if (searchTerm) {
                nextCursor = last?.data().citizen || null; // Use citizen name for search.
            } else {
                nextCursor = last?.data().createdAt.toMillis() || null; // Use timestamp for browse.
            }
        }

        return res.status(200).json({ allUsersReq, nextCursor });

    } catch (error) {
        console.log("Get all requests error, ", error);
        return res.status(500).json({ type: false, message: "Server Error!" })
    }
});

// Fetch users request by id ☑️
router.get('/user-get', async (req, res) => {
    try {
        const { requestId } = req.query

        const requestSnapShot = await db.collection('requests').doc(requestId).get();
        res.status(200).json({ type: true, userReq: requestSnapShot.data() })

    } catch (error) {
        console.log("Fetch users request error", error);
        res.status(500).json({ type: true, message: "Server Error!" })
    }
});

// Approve user request ☑️
router.post('/approve', async (req, res) => {
    const { requestId } = req.body;

    try {
        const reqRef = db.collection('requests').doc(requestId);

        await reqRef.update({
            status: "Approved"
        });
        res.status(200).json({type: true, message: "Request Approved!"})

    } catch (error) {
        console.log("Request approve error.", error);
        res.status(500).json({ type: false, message: "Server Error!" });
    }
});

// Approve user request ☑️
router.post('/reject', async (req, res) => {

    const { requestId, message } = req.body;
    console.log(req.body);
    

    try {
        const reqRef = db.collection('requests').doc(requestId);

        await reqRef.update({
            status: "Rejected",
            message
        });
        res.status(200).json({ type: true, message: "Request Rejected!" })

    } catch (error) {
        console.log("Request reject error.", error);
        res.status(500).json({ type: false, message: "Server Error!" });
    }
});

export default router;