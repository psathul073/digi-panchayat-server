import express, { json } from 'express';
import admin from '../Config/firebase.js';

const router = express.Router();
const db = admin.firestore();

// Fetch all users ✅
router.get('/get', async (req, res) => {

    try {
        const { limit, startAfter, searchTerm } = req.query;
        console.log(searchTerm);
        

        const sortOrder = searchTerm ? 'asc' : 'desc';
        const usersRef = db.collection('users').where('role', '==','staff');

        let query;

        if (searchTerm) {
            // Search by title prefix, so order by title.
            query = usersRef.orderBy('username', sortOrder).startAt(searchTerm).endAt(searchTerm + '\uf8ff');
            // If want next page.
            if (startAfter) {
                query = query.startAfter(startAfter); // startAfter last title.
            }
        } else {
            // No search, so sort by createdAt.
            query = usersRef.orderBy('createdAt', sortOrder);
            if (startAfter) {
                const timestamp = admin.firestore.Timestamp.fromMillis(Number(startAfter));
                query = query.startAfter(timestamp); // startAfter last createdAt.
            }
        }

        query = query.limit(Number(limit));

        // Get all users snapshot.
        const snapshot = await query.get();
        // Users..
        const users = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        }));

        // last service "createdAt" to use in the next page
        const last = snapshot.docs[snapshot.docs.length - 1];
        let nextCursor = null;
        if (last) {
            if (searchTerm) {
                nextCursor = last?.data().username || null; // Use username for search.

            } else {
                nextCursor = last?.data().createdAt.toMillis() || null; // Use timestamp for browse.
            }
        }

        return res.status(200).json({ users, nextCursor });

    } catch (error) {
        console.error("Users fetch Error:", error);
        res.status(500).json({ type: false, message: "Server Error!" })
    }

});

// Delete user ✅
router.delete('/delete', async (req, res) => {

    try {
        const { userId } = req.query;
        await admin.auth().deleteUser(userId);
        console.log('Auth user deleted done ✅');
        const userRef = db.collection('users').doc(userId);
        await userRef.delete();
        console.log('User deleted done ☑️');
        return res.status(200).json({ type: true, message: 'User deleted!' })

    } catch (error) {
        console.error("User Delete Error:", error);
        res.status(500).json({ type: false, message: "Server error" });
    }

});


export default router