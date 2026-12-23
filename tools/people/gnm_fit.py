"""Fit one GNM head (Google, Apache 2.0) to several pictures of one painted person.

    python gnm_fit.py out.npz picture...

Runs in GNM's own environment (see fetch.sh). The result only guides the shape of our heads.
"""
import sys
import time

import numpy as np
from PIL import Image
from gnm.prediction import gnm_loader
from gnm.prediction.fitter import collection as C, first_order_fitter, forward, parameters as PM
from gnm.prediction.fitter.losses import face_losses
from gnm.prediction.fitter.processors import (box, gmr as gmrp, image_io, intrinsics, landmark_weights,
                                              landmarks as lmp, pipeline, pnp_initializer)
from gnm.prediction.fitter.scenarios import collection_builder, presets, scenario
from gnm.prediction.models import catalog
from gnm.prediction.predictors import gmr, landmarks
from gnm.prediction.predictors.detectors import iterative_detector
from gnm.shape import gnm_jax, gnm_numpy

out, files = sys.argv[1], sys.argv[2:]
S = 900
ims = []
for f in files:
    im = Image.open(f).convert('RGB')
    k = S / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    a = Image.new('RGB', (S, S), im.getpixel((2, 2)))
    a.paste(im, ((S - im.width) // 2, (S - im.height) // 2))
    ims.append(np.asarray(a))
t = time.time()
V4, HEAD = gnm_numpy.GNMMajorVersion.V4, gnm_numpy.GNMVariant.HEAD
lm = landmarks.LandmarkModel.from_remote(version=V4, variant=HEAD, preset=catalog.LandmarkModelPreset.VIT_LARGE)
gm = gmr.GMRModel.from_remote(version=V4, variant=HEAD, preset=catalog.GMRModelPreset.VIT_LARGE,
                              signature='inference_with_camera_to_image')
g = gnm_loader.load_gnm_from_remote(gnm_numpy.GNM, version=V4, variant=HEAD)
gj = gnm_jax.GNM.from_gnm(g)
print('models', time.time() - t, flush=True)
one = len(ims) == 1
kind = scenario.Scenario.SINGLE_PERSON_IMAGE if one else scenario.Scenario.SINGLE_PERSON_IMAGES
b = collection_builder.CollectionBuilder.from_scenario(
    kind, gnm_np=g, image_processor=image_io.ImageProcessor.from_images(ims))
fit = first_order_fitter.FirstOrderFitter(
    stages=presets.single_image_preset() if one else presets.same_person_preset(),
    forward_fn=lambda parameters, collection: forward.landmark_fitting_forward(
        gnm_jnp=gj, parameters=parameters, collection=collection),
    losses=face_losses.build_face_loss(gnm_np=g), verbose=False)
pipe = pipeline.ProcessorPipeline(processors=(
    b.processors[0], box.IndependentImageBoxProcessor(detector=iterative_detector.IterativeDetector(model=lm)),
    lmp.DenseLandmarksProcessor(model=lm, refinement_steps=0), *b.processors[1:],
    landmark_weights.OutOfFrameWeightsProcessor(), intrinsics.IntrinsicsFromImageSizeProcessor(),
    gmrp.GMRProcessor(model=gm, gnm_np=g), pnp_initializer.GNMPnPInitializer(gnm_np=g), fit))
obs, par = pipe.process(C.Collection(), PM.FittingParameters())
print('fitted', time.time() - t, flush=True)
idn, ex, rot, tr = (np.asarray(getattr(par.gnm, k).value) for k in ('identity', 'expression', 'rotations', 'translation'))
print(idn.shape, ex.shape, rot.shape, tr.shape, [a for a in dir(g) if not a.startswith('_')])
i0, z = idn.reshape(-1, idn.shape[-1])[0], np.zeros
keep = {'identity': i0, 'expression': ex, 'rotations': rot, 'translation': tr, 'points': np.asarray(obs.points),
        'images': np.stack(ims)}
keep['neutral'] = np.asarray(g(identity=i0, expression=z(ex.shape[-1]), rotations=z((4, 3)), translation=z(3)))
for k, e in enumerate(ex.reshape(-1, ex.shape[-1])):
    keep[f'posed{k}'] = np.asarray(g(identity=i0, expression=e, rotations=z((4, 3)), translation=z(3)))
for a in ('triangles', 'faces', 'template_vertices', 'vertex_groups', 'joint_names', 'joints'):
    v = getattr(g, a, None)
    print(a, type(v), getattr(v, 'shape', None))
    if isinstance(v, np.ndarray):
        keep['g_' + a] = v
np.savez(out, **keep)
