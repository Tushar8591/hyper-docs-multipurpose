const express = require('express');
const router = express.Router();
const File = require('../models/File');
const DocumentVersion = require('../models/DocumentVersion');
const Comment = require('../models/Comment');
const auth = require('../middleware/auth');

router.use(auth);

// Get files for a folder (or root if parent=null)
router.get('/', async (req, res) => {
  try {
    const parent = req.query.parent || null;
    const files = await File.find({ owner: req.user.id, parent }).sort({ createdAt: -1 });
    res.json(files);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get single file detail (for opening in editor)
router.get('/:id', async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) return res.status(404).json({ msg: 'File not found' });
    res.json(file);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get breadcrumbs path for a folder
router.get('/path/:id', async (req, res) => {
  try {
    const path = [];
    let currentId = req.params.id;
    while (currentId) {
      const folder = await File.findById(currentId).select('title parent');
      if (!folder) break;
      path.unshift(folder);
      currentId = folder.parent;
    }
    res.json(path);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Create a new file or folder
router.post('/', async (req, res) => {
  try {
    const { title, type, parent } = req.body;
    const newFile = new File({
      title,
      type,
      parent: parent || null,
      owner: req.user.id
    });

    const file = await newFile.save();
    res.json(file);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Rename file, update content, or move
router.put('/:id', async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) return res.status(404).json({ msg: 'File not found' });
    if (file.owner.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    file.title = req.body.title || file.title;
    if (req.body.parent !== undefined) {
      if (req.body.parent !== null) {
        const parentFolder = await File.findById(req.body.parent);
        if (!parentFolder || parentFolder.owner.toString() !== req.user.id) {
          return res.status(401).json({ msg: 'Not authorized for parent folder' });
        }
      }
      file.parent = req.body.parent;
    }
    if (req.body.content !== undefined) file.content = req.body.content;

    await file.save();
    res.json(file);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Beacon save (specifically for tab close/unmount)
router.post('/:id/beacon-save', async (req, res) => {
  try {
    // navigator.sendBeacon often sends text or blobs
    // We need to parse it manually if it arrives as raw text
    let data = req.body;
    if (typeof data === 'string') {
        data = JSON.parse(data);
    }
    
    await File.findByIdAndUpdate(req.params.id, { content: data.content });
    res.sendStatus(204);
  } catch (err) {
    res.sendStatus(500);
  }
});

// Delete file/folder
router.delete('/:id', async (req, res) => {
  try {
    // recursively delete... code omitted for brevity as per original, wait I should include it
    const file = await File.findById(req.params.id);
    if (!file) return res.status(404).json({ msg: 'File not found' });
    if (file.owner.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    const deleteChildren = async (parentId) => {
      const children = await File.find({ parent: parentId });
      for (const child of children) {
        if (child.type === 'folder') await deleteChildren(child._id);
        await File.deleteOne({ _id: child._id });
      }
    };
    
    if (file.type === 'folder') await deleteChildren(file._id);
    await File.deleteOne({ _id: req.params.id });
    res.json({ msg: 'File removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// ---------- Document Versions API ----------

// Save a new version snapshot
router.post('/:id/versions', async (req, res) => {
  try {
    const version = new DocumentVersion({
      fileId: req.params.id,
      content: req.body.content
    });
    await version.save();
    res.json(version);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get version history
router.get('/:id/versions', async (req, res) => {
  try {
    const versions = await DocumentVersion.find({ fileId: req.params.id }).sort({ createdAt: -1 });
    res.json(versions);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// ---------- Comments API ----------

// Add a comment
router.post('/:id/comments', async (req, res) => {
  try {
    const comment = new Comment({
      fileId: req.params.id,
      author: req.user.id,
      selectedText: req.body.selectedText,
      comment: req.body.comment
    });
    await comment.save();
    
    const populatedComment = await Comment.findById(comment._id).populate('author', 'name email');
    res.json(populatedComment);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get comments for a document
router.get('/:id/comments', async (req, res) => {
  try {
    const comments = await Comment.find({ fileId: req.params.id })
      .populate('author', 'name email')
      .sort({ createdAt: -1 });
    res.json(comments);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Resolve/Delete comment
router.delete('/:id/comments/:commentId', async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ msg: 'Comment not found' });
    if (comment.author.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });

    await Comment.deleteOne({ _id: req.params.commentId });
    res.json({ msg: 'Comment removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
