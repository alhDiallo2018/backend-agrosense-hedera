const { randomUUID } = require('crypto');
const path = require('path');
const Project = require('../models/Project');
const ProjectUpdate = require('../models/ProjectUpdate');
const hedera = require('../services/hedera'); // adapté
const User = require('../models/User');

function generateId() {
  return randomUUID();
}

async function listProjects(req, res) {
  try {
    const projects = await Project.find().sort({ createdAt: -1 }).lean();
    res.json(projects);
  } catch (err) {
    console.error('listProjects', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function getProject(req, res) {
  try {
    const project = await Project.findOne({ id: req.params.id }).lean();
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
    const updates = await ProjectUpdate.find({ projectId: project.id }).sort({ createdAt: -1 }).lean();
    res.json({ ...project, updates });
  } catch (err) {
    console.error('getProject', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function createProject(req, res) {
  try {
    // Expect multipart/form-data
    const {
      farmerId,
      farmerName,
      title,
      description,
      cropType,
      location,
      totalInvestmentNeeded,
      startDate,
      harvestDate,
      estimatedYield,
      yieldUnit
    } = req.body;

    if (!farmerId || !title || !description || !totalInvestmentNeeded) {
      return res.status(400).json({ success: false, error: 'Missing fields' });
    }

    // Create Hedera token (wrap your service)
    const totalTokens = Math.round(Number(totalInvestmentNeeded) / 100);
    const tokenSymbol = `AGRO${(cropType || 'X').toString().substring(0, 4).toUpperCase()}`;
    const tokenName = `${title} - ${cropType}`;

    const tokenRes = await hedera.createToken({
      tokenName,
      tokenSymbol,
      initialSupply: totalTokens,
      decimals: 0,
      maxSupply: totalTokens
    });

    // Build imagePaths from uploaded files
    const imageUrls = [];
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        // Expose relative path (/uploads/filename)
        imageUrls.push(`/uploads/${path.basename(file.path)}`);
      });
    }

    const id = `project_${generateId()}`;
    const projectDoc = new Project({
      id,
      tokenId: tokenRes.tokenId,
      tokenSymbol,
      farmerId,
      farmerName,
      title,
      description,
      cropType,
      location,
      totalInvestmentNeeded: Number(totalInvestmentNeeded),
      totalTokens,
      availableTokens: totalTokens,
      tokenPrice: 100,
      startDate: startDate ? new Date(startDate) : null,
      harvestDate: harvestDate ? new Date(harvestDate) : null,
      estimatedYield: estimatedYield ? Number(estimatedYield) : 0,
      yieldUnit,
      status: 'funding',
      imageUrls,
      isRealBlockchain: true
    });

    await projectDoc.save();

    // Optionally link to user's created project list (if you keep references)
    // await User.updateOne({ id: farmerId }, { $push: { projects: id } });

    console.info('✅ Projet créé avec succès:', projectDoc.id);

    return res.status(201).json({ success: true, project: projectDoc.toObject(), token: tokenRes });
  } catch (err) {
    console.error('createProject error', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function addProjectUpdate(req, res) {
  try {
    const { id } = req.params;
    const { title, description, type = 'update' } = req.body;
    const images = [];

    if (req.files && req.files.length > 0) {
      req.files.forEach(file => images.push(`/uploads/${path.basename(file.path)}`));
    }

    const project = await Project.findOne({ id });
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const update = new ProjectUpdate({
      id: `upd_${generateId()}`,
      projectId: id,
      title,
      description,
      images,
      type
    });

    await update.save();
    res.json({ success: true, update: update.toObject() });
  } catch (err) {
    console.error('addProjectUpdate', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = {
  listProjects,
  getProject,
  createProject,
  addProjectUpdate
};
