import type { Request, Response } from 'express';

export const onRequestOrResponseClose = (req: Request, res: Response, listener: () => void): void => {
  res.once('close', listener);
  req.once('close', listener);
};
