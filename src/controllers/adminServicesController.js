// Contrôleur Admin Services - stockage en mémoire pour développement
// Remplacez par un accès à votre base de données quand prêt.

let _services = [];

const genId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;

const normalizeSort = (sortBy) => {
  const allowed = ['createdAt','name','price'];
  return allowed.includes(sortBy) ? sortBy : 'createdAt';
};

const getAllServices = (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const sortBy = normalizeSort(req.query.sortBy);
    const sortOrder = (req.query.sortOrder || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
    const search = (req.query.search || '').toString().trim().toLowerCase();
    const category = (req.query.category || '').toString().trim();

    let list = _services.slice();

    if (search) {
      list = list.filter(s =>
        (s.name || '').toLowerCase().includes(search) ||
        (s.description || '').toLowerCase().includes(search)
      );
    }
    if (category && category !== 'all') {
      list = list.filter(s => s.category === category);
    }

    list.sort((a,b) => {
      const va = a[sortBy];
      const vb = b[sortBy];
      if (va == null && vb == null) return 0;
      if (va == null) return sortOrder === 'asc' ? -1 : 1;
      if (vb == null) return sortOrder === 'asc' ? 1 : -1;
      if (sortBy === 'createdAt' || sortBy === 'price') {
        return sortOrder === 'asc' ? (va - vb) : (vb - va);
      }
      // default string compare for name
      return sortOrder === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const end = start + limit;
    const data = list.slice(start, end);

    return res.json({ data, meta: { total, totalPages, page, limit, sortBy, sortOrder } });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Failed to list services' });
  }
};

const createService = (req, res) => {
  try {
    const body = req.body || {};
    const name = body.name;
    const category = body.category || 'formation';
    const description = body.description || '';
    const price = body.price;
    const duration = body.duration || '';
    const maxParticipants = body.maxParticipants;
    const status = body.status || 'active';

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ status: 'error', message: '"name" is required (min 2 chars)' });
    }

    // If a file was uploaded via multer, build a public URL
    let image = body.image || '';
    if (req.file && req.file.filename) {
      image = `/uploads/services/${req.file.filename}`;
    }

    const now = Date.now();
    const item = {
      id: genId(),
      name: String(name).trim(),
      category: String(category),
      description: String(description || ''),
      price: isNaN(Number(price)) ? 0 : Number(price),
      duration: String(duration || ''),
      maxParticipants: isNaN(Number(maxParticipants)) ? 0 : Number(maxParticipants),
      participants: 0,
      status: typeof status === 'string' ? status : 'active',
      image,
      createdAt: now,
    };
    _services.unshift(item);
    return res.status(201).json({ data: item });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Failed to create service', details: e?.message });
  }
};

const updateService = (req, res) => {
  try {
    const { id } = req.params;
    const idx = _services.findIndex(s => s.id === id);
    if (idx === -1) return res.status(404).json({ status: 'error', message: 'Service not found' });
    const prev = _services[idx];
    const payload = req.body || {};
    const next = { ...prev };

    ['name','category','description','duration','status'].forEach(k => {
      if (payload[k] !== undefined) next[k] = payload[k];
    });
    if (payload.price !== undefined) next.price = isNaN(Number(payload.price)) ? prev.price : Number(payload.price);
    if (payload.maxParticipants !== undefined) next.maxParticipants = isNaN(Number(payload.maxParticipants)) ? prev.maxParticipants : Number(payload.maxParticipants);
    if (req.file && req.file.filename) {
      next.image = `/uploads/services/${req.file.filename}`;
    } else if (payload.image !== undefined) {
      next.image = payload.image;
    }

    _services[idx] = next;
    return res.json({ data: next });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Failed to update service', details: e?.message });
  }
};

const deleteService = (req, res) => {
  try {
    const { id } = req.params;
    const idx = _services.findIndex(s => s.id === id);
    if (idx === -1) return res.status(404).json({ status: 'error', message: 'Service not found' });
    const removed = _services.splice(idx, 1)[0];
    return res.json({ data: removed });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Failed to delete service' });
  }
};

const updateServiceStatus = (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!['active','inactive','draft'].includes(status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid status' });
    }
    const idx = _services.findIndex(s => s.id === id);
    if (idx === -1) return res.status(404).json({ status: 'error', message: 'Service not found' });
    _services[idx].status = status;
    return res.json({ data: _services[idx] });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Failed to update status' });
  }
};

module.exports = {
  getAllServices,
  createService,
  updateService,
  deleteService,
  updateServiceStatus,
};
