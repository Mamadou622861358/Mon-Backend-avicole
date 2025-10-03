const fs = require('fs');
const path = require('path');

const deleteFile = (filePath) => {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error('Erreur lors de la suppression du fichier:', error);
  }
};

module.exports = {
  deleteFile
};