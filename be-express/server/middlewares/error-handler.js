function notFound(req, res) {
  res.status(404).json({ message: 'Không tìm thấy route' });
}

function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Body không phải JSON hợp lệ' });
    return;
  }
  console.error(err);
  res.status(500).json({ message: 'Lỗi server' });
}

module.exports = { notFound, errorHandler };
