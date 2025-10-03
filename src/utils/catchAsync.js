/**
 * Wrapper pour les fonctions async afin de capturer automatiquement les erreurs
 * et les passer au middleware de gestion d'erreurs global
 */
const catchAsync = (fn) => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

module.exports = catchAsync;
