const equipmentService = require('../services/equipmentService');

async function getAllEquipment(req, res, next) {
  try {
    const result = await equipmentService.listEquipment(req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function createEquipment(req, res, next) {
  try {
    const created = await equipmentService.createEquipment(req.body);
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

async function updateEquipment(req, res, next) {
  try {
    const updated = await equipmentService.updateEquipment(req.params.id, req.body);
    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

async function deleteEquipment(req, res, next) {
  try {
    const result = await equipmentService.deleteEquipment(req.params.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAllEquipment,
  createEquipment,
  updateEquipment,
  deleteEquipment,
};
