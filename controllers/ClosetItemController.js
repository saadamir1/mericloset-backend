const ClosetItem = require('../models/ClosetItem');

// Add item to closet
const addItemToCloset = async (req, res) => {
    const { closetId } = req.params;
    const { productId, customNotes } = req.body;
    try {
        const existing = await ClosetItem.findOne({ closet: closetId, product: productId }).populate('product');
        if (existing) {
            return res.status(200).json(existing);
        }
        const closetItem = new ClosetItem({ closet: closetId, product: productId, customNotes });
        await closetItem.save();
        const populated = await ClosetItem.findById(closetItem._id).populate('product');
        res.status(201).json(populated);
    } catch (error) {
        console.error('Error adding item to closet:', error);
        res.status(500).json({ message: 'Error adding item to closet' });
    }
};

const updateClosetItem = async (req, res) => {
    const { closetId, itemId } = req.params;
    const { customNotes } = req.body;
    try {
        const closetItem = await ClosetItem.findOneAndUpdate(
            { _id: itemId, closet: closetId },
            { customNotes: customNotes == null ? '' : String(customNotes) },
            { new: true },
        ).populate('product');
        if (!closetItem) {
            return res.status(404).json({ message: 'Item not found in closet' });
        }
        res.status(200).json(closetItem);
    } catch (error) {
        console.error('Error updating closet item:', error);
        res.status(500).json({ message: 'Error updating closet item' });
    }
};

// Remove item from closet
const removeItemFromCloset = async (req, res) => {
    const { closetId, itemId } = req.params; // Extract closetId and itemId from request parameters
    try {
        const closetItem = await ClosetItem.findOneAndDelete({ _id: itemId, closet: closetId }); // Find and delete the closet item
        if (!closetItem) {
            return res.status(404).json({ message: 'Item not found in closet' }); // Handle case where item doesn't exist
        }
        res.status(200).json({ message: 'Item removed from closet successfully' }); // Return success message
    } catch (error) {
        console.error('Error removing item from closet:', error);
        res.status(500).json({ message: 'Error removing item from closet' }); // Handle error
    }
};

// Get items in closet
const getClosetItems = async (req, res) => {
    const { closetId } = req.params; // Extract closetId from request parameters
    try {
        const items = await ClosetItem.find({ closet: closetId }).populate('product'); // Fetch items related to the closet and populate product details
        res.status(200).json(items); // Return the found items
    } catch (error) {
        console.error('Error fetching closet items:', error);
        res.status(500).json({ message: 'Error fetching closet items' }); // Handle error
    }
};

module.exports = {
    addItemToCloset,
    removeItemFromCloset,
    getClosetItems,
    updateClosetItem,
};
