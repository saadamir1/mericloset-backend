const express = require('express');
const {
    addItemToCloset,
    removeItemFromCloset,
    getClosetItems,
    updateClosetItem,
} = require('../controllers/ClosetItemController');

const router = express.Router();

router.post('/:closetId/items', addItemToCloset);
router.patch('/:closetId/items/:itemId', updateClosetItem);
router.delete('/:closetId/items/:itemId', removeItemFromCloset);
router.get('/:closetId/items', getClosetItems);

module.exports = router;
