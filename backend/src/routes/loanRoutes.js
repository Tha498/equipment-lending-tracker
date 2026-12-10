const express = require('express');
const loanController = require('../controllers/loanController');

const router = express.Router();

router.get('/', loanController.getAllLoans);
router.post('/', loanController.createLoan);
router.patch('/:id/return', loanController.returnLoan);

module.exports = router;
