const { randomUUID } = require('crypto');
const path = require('path');
const Project = require('../models/Project');
const ProjectUpdate = require('../models/ProjectUpdate');
const hedera = require('../services/hedera');
const User = require('../models/User');

function generateId() {
  return randomUUID();
}

// CORRECTION: Fonction pour générer des URLs absolues
function getAbsoluteImageUrl(filename) {
  const baseUrl = process.env.BASE_URL || 'https://backend-agrosense-hedera.onrender.com';
  return `${baseUrl}/uploads/${path.basename(filename)}`;
}

async function listProjects(req, res) {
  try {
    const projects = await Project.find().sort({ createdAt: -1 }).lean();
    
    // CORRECTION: Convertir les URLs relatives en absolues
    const projectsWithAbsoluteUrls = projects.map(project => ({
      ...project,
      imageUrls: project.imageUrls.map(url => 
        url.startsWith('http') ? url : getAbsoluteImageUrl(url)
      )
    }));
    
    res.json(projectsWithAbsoluteUrls);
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
    
    // CORRECTION: Convertir les URLs relatives en absolues
    const projectWithAbsoluteUrls = {
      ...project,
      imageUrls: project.imageUrls.map(url => 
        url.startsWith('http') ? url : getAbsoluteImageUrl(url)
      ),
      updates: updates.map(update => ({
        ...update,
        images: update.images.map(url => 
          url.startsWith('http') ? url : getAbsoluteImageUrl(url)
        )
      }))
    };
    
    res.json(projectWithAbsoluteUrls);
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

    // Create Hedera token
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

    // CORRECTION: Générer des URLs absolues pour les images
    const imageUrls = [];
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        // Utiliser des URLs absolues au lieu de chemins relatifs
        imageUrls.push(getAbsoluteImageUrl(file.filename));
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

    console.info('✅ Projet créé avec succès:', projectDoc.id);

    return res.status(201).json({ 
      success: true, 
      project: {
        ...projectDoc.toObject(),
        imageUrls // Déjà en URLs absolues
      }, 
      token: tokenRes 
    });
  } catch (err) {
    console.error('createProject error', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function addProjectUpdate(req, res) {
  try {
    const { id } = req.params;
    const { title, description, type = 'update' } = req.body;
    
    // CORRECTION: Générer des URLs absolues pour les images des mises à jour
    const images = [];
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        images.push(getAbsoluteImageUrl(file.filename));
      });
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
    
    res.json({ 
      success: true, 
      update: {
        ...update.toObject(),
        images // Déjà en URLs absolues
      } 
    });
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