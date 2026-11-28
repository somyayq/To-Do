import { taskPayload } from "./taskValidation.js";

export function createTaskSyncHandler({ Operation, isValidObjectId }) {
  return async (req, res) => {
    const { agent_id, base_revision, operation_id } = req.body;
    if (
      !isValidObjectId(req.params.id) ||
      !isValidObjectId(agent_id) ||
      !Number.isInteger(base_revision) ||
      base_revision < 0 ||
      typeof operation_id !== "string" ||
      operation_id.length > 100
    ) {
      return res
        .status(400)
        .json({ message: "Invalid task identity or revision." });
    }
    let payload;
    try {
      payload = taskPayload(req.body);
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }
    try {
      const existing = await Operation.findById(req.params.id);
      if (existing && String(existing.agent_id) !== agent_id)
        return res
          .status(403)
          .json({ message: "This task belongs to another workspace." });
      if (existing?.last_operation_id === operation_id)
        return res.json(existing);
      if (!existing) {
        if (base_revision !== 0)
          return res
            .status(409)
            .json({
              message: "Task was deleted elsewhere.",
              task: {
                ...req.body,
                deleted_at: new Date().toISOString(),
                revision: base_revision + 1,
              },
            });
        const task = await Operation.create({
          ...payload,
          _id: req.params.id,
          agent_id,
          revision: 1,
          last_operation_id: operation_id,
        });
        return res.status(201).json(task);
      }
      if ((existing.revision || 0) !== base_revision)
        return res
          .status(409)
          .json({ message: "Task changed elsewhere.", task: existing });
      const task = await Operation.findOneAndUpdate(
        {
          _id: req.params.id,
          agent_id,
          ...(base_revision === 0
            ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] }
            : { revision: base_revision }),
        },
        {
          $set: { ...payload, last_operation_id: operation_id },
          $inc: { revision: 1 },
        },
        { returnDocument: "after", runValidators: true },
      );
      if (!task)
        return res
          .status(409)
          .json({
            message: "Task changed elsewhere.",
            task: await Operation.findById(req.params.id),
          });
      res.json(task);
    } catch (error) {
      if (error.code === 11000)
        return res
          .status(409)
          .json({
            message: "Task changed elsewhere.",
            task: await Operation.findById(req.params.id),
          });
      res
        .status(
          error.name === "ValidationError" || error.name === "CastError"
            ? 400
            : 500,
        )
        .json({
          message: "Could not save this task. Your local changes are kept.",
        });
    }
  };
}
