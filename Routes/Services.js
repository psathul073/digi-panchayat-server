import express, { json } from 'express';
import admin from '../Config/firebase.js';

const router = express.Router();
const db = admin.firestore();
db.settings({ ignoreUndefinedProperties: true }); // To prevents firestore undefined situation.


// Fetch all services ✅
router.get('/get-all', async (req, res) => {

    try {
        const { limit, startAfter, searchTerm } = req.query;

        const sortOrder = searchTerm ? 'asc' : 'desc';
        const serviceRef = db.collection('service');

        let query;

        if (searchTerm) {
            // Search by title prefix, so order by title.
            query = serviceRef.orderBy('title', sortOrder).startAt(searchTerm).endAt(searchTerm + '\uf8ff');

            if (startAfter) {
                query = query.startAfter(startAfter); // startAfter last title.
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

        // Get all services.
        const snapshot = await query.get();

        const services = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        }));

        // last service "createdAt" to use in the next page
        const last = snapshot.docs[snapshot.docs.length - 1];
        let nextCursor = null;
        if (last) {
            if (searchTerm) {
                nextCursor = last?.data().title || null; // Use title for search.

            } else {
                nextCursor = last?.data().createdAt.toMillis() || null; // Use timestamp for browse.
            }
        }

        return res.status(200).json({ services, nextCursor });

    } catch (error) {
        res.status(500).json({ type: false, message: "Server Error!" })
    }

});

// Fetch service by Id ☑️
router.get('/get', async (req, res) => {

    try {
        const { serviceId } = req.query;

        const servicesRef = db.collection('service').doc(serviceId);
        const serviceSnap = await servicesRef.get();

        if (serviceSnap.exists) {

            const service = serviceSnap.data();
            return res.status(200).json({ id: serviceSnap.id, ...service });
        };

    } catch (error) {
        res.status(500).json({ type: false, message: "Server Error!" })
    }

});

// Add service ✅
router.post('/add', async (req, res) => {

    try {
        const { title, description, fields } = req.body;
        // Parse the JSON string.
        const parseFields = JSON.parse(fields);
        const uid = req.user.uid;

        // Check service already exist.
        const serviceQuery = await db.collection('service').where('title', '==', title).get();
        const userDoc = await db.collection('users').doc(uid).get(); // user data.
        const user = userDoc.data();

        if (serviceQuery.empty) {

            const result = await db.collection('service').add({
                title,
                description,
                fields: parseFields,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });

            const serviceTitle = await result.get(); // service title.

            // Add logs...
            await db.collection('logs').add({
                action: "New service",
                performedBy: {
                    uid: uid,
                    role: "admin",
                    name: user.username
                },
                details: {
                    serviceTitle: serviceTitle.data().title,
                    status: "Admin added new service"
                },
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });


            return res.status(200).json({ type: true, message: "Service Created!" })
        }
        else {
            return res.status(200).json({ type: true, message: "Service Already exist!" })
        }

    } catch (error) {
        console.error("Service Add Error:", error);
        res.status(500).json({ type: false, message: "Server error" });
    }


});

// Edit service ✅
router.post('/edit', async (req, res) => {

    try {
        const { title, description, fields, serviceId } = req.body;
        // Parse the JSON string.
        const parseFields = JSON.parse(fields);

        const serviceRef = db.collection('service').doc(serviceId);

        await serviceRef.update({
            title,
            description,
            fields: parseFields,
        });

        return res.status(200).json({ type: true, message: 'Service Updated!' })

    } catch (error) {
        console.error("Service Edit Error:", error);
        res.status(500).json({ type: false, message: "Server error" });
    }

});

// Approve service ✅
router.patch('/update', async (req, res) => {
    try {
        console.log(req.query);
        
    } catch (error) {
        console.log("Update service error.", error);
        res.send(500).json({type: false, message: "Server error"})
    }
});

// Delete service ✅
router.delete('/delete', async (req, res) => {

    try {
        const { serviceId } = req.query;
        const uid = req.user.uid;

        const serviceRef = db.collection('service').doc(serviceId);
        await serviceRef.delete();
        console.log('Service deleted ✅');

        const userDoc = await db.collection('users').doc(uid).get();
        const user = userDoc.data();

        // Add logs...
        await db.collection('logs').add({
            action: "Delete service",
            performedBy: {
                uid: uid,
                role: "admin",
                name: user.username
            },
            details: {
                serviceId: serviceId,
                status: "Admin delete service"
            },
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return res.status(200).json({ type: true, message: 'Service deleted!' })

    } catch (error) {
        console.error("Service Delete Error:", error);
        res.status(500).json({ type: false, message: "Server error" });
    }

});

// Send updates ☑️
router.post('/send', async (req, res) => {

    try {

        const { message } = req.body;

        await db.collection('messages').doc('latest').set({
            text: message,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return res.status(200).json({ type: true, message: 'Message Saved!' })

    } catch (error) {
        res.status(500).json({ type: false, message: "Server Error!" })
    }

});

// Fetch update ☑️
router.get('/update-get', async (req, res) => {

    try {

        const msgSnapshot = await db.collection('messages').doc('latest').get();

        return res.status(200).json({ type: true, message: msgSnapshot.data()?.text })

    } catch (error) {
        res.status(500).json({ type: false, message: "Server Error!" })
    }

});


export default router;