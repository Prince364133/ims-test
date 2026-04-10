'use strict';
const ReleaseNote = require('../../models/superadmin/ReleaseNote');

exports.list = async (req, res) => {
    try {
        const notes = await ReleaseNote.find().sort({ version: -1, createdAt: -1 });
        res.json(notes);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.listPublished = async (req, res) => {
    try {
        const notes = await ReleaseNote.find({ isPublished: true }).sort({ version: -1, createdAt: -1 });
        res.json(notes);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.create = async (req, res) => {
    try {
        const note = await ReleaseNote.create({
            ...req.body,
            createdBy: req.superAdmin._id
        });
        res.status(201).json(note);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const note = await ReleaseNote.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(note);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.remove = async (req, res) => {
    try {
        await ReleaseNote.findByIdAndDelete(req.params.id);
        res.json({ message: 'Release note deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
