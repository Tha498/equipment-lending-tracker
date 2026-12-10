const loanService = require('../services/loanService');

async function getAllLoans(req, res, next) {
  try {
    const result = await loanService.listLoans(req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function createLoan(req, res, next) {
  try {
    const created = await loanService.createLoan(req.body);
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

async function returnLoan(req, res, next) {
  try {
    const updated = await loanService.returnLoan(req.params.id);
    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAllLoans,
  createLoan,
  returnLoan,
};
