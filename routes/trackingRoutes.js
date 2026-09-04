const express = require('express');
const router = express.Router();
const {
    createTracking,
    getUserTracking,
    getTrackingById,
    updateTracking,
    deleteTracking,
    recommendProducts
} = require('../controllers/TrackingController');

const Tracking = require('../models/Tracking');

router.get('/', async (req, res) => {
    try {
        const trackingRecords = await Tracking.find().populate('user product');
        res.status(200).json(trackingRecords);
    } catch (error) {
        console.error('Error fetching tracking records:', error.message);
        res.status(500).json({ message: 'Server error while fetching tracking records.' });
    }
});

router.post('/', createTracking);

router.get('/user/:userId', getUserTracking);

// Must be before /:trackingId
router.get('/recommendations/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        const recommendedProducts = await recommendProducts(userId);
        res.status(200).json(recommendedProducts);
    } catch (error) {
        console.error('Error fetching recommendations:', error.message);
        res.status(500).json({ message: 'Error fetching recommendations' });
    }
});

router.get('/:trackingId', getTrackingById);
router.put('/:trackingId', updateTracking);
router.delete('/:trackingId', deleteTracking);

module.exports = router;
