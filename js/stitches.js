// İLMEK REHBERİ: temel şiş ve tığ ilmekleri, kısa adımlarla. Her ilmek için seçili dilde video araması açılabilir.
export const STITCH_GUIDE = [
  { id: 'cast-on', craft: 'k', name: 'Long-tail cast on', steps: [
    'Make a slip knot on the needle, leaving a tail about 3 times the width of your piece.',
    'Hold the tail over your thumb and the working yarn over your index finger.',
    'Go up through the thumb loop, catch the yarn from your finger and pull it through.',
    'Drop the thumb loop and gently tighten. Repeat for each stitch.'] },
  { id: 'knit', craft: 'k', name: 'Knit stitch (k)', steps: [
    'With the yarn at the back, insert the right needle from front to back into the first stitch.',
    'Wrap the yarn around the right needle counterclockwise.',
    'Pull the new loop through and slide the old stitch off the left needle.'] },
  { id: 'purl', craft: 'k', name: 'Purl stitch (p)', steps: [
    'With the yarn at the front, insert the right needle from back to front into the first stitch.',
    'Wrap the yarn around the right needle counterclockwise.',
    'Push the new loop back through and slide the old stitch off the left needle.'] },
  { id: 'k2tog', craft: 'k', name: 'Knit two together (k2tog)', steps: [
    'Insert the right needle knitwise into the next two stitches at once.',
    'Knit them together as one stitch. This decrease leans to the right.'] },
  { id: 'ssk', craft: 'k', name: 'Slip, slip, knit (ssk)', steps: [
    'Slip two stitches knitwise, one at a time, to the right needle.',
    'Insert the left needle into the front of both and knit them together. This decrease leans to the left.'] },
  { id: 'yo', craft: 'k', name: 'Yarn over (yo)', steps: [
    'Bring the yarn to the front between the needles.',
    'Knit the next stitch. The yarn goes over the needle and makes a new stitch with a small hole.'] },
  { id: 'bind-off', craft: 'k', name: 'Bind off', steps: [
    'Knit two stitches.',
    'Lift the first stitch over the second and off the needle.',
    'Knit one more stitch and repeat. At the end, cut the yarn and pull it through the last stitch.'] },
  { id: 'slipknot', craft: 'c', name: 'Slip knot', steps: [
    'Make a loop so the tail crosses over the working yarn.',
    'Pull the working yarn through the loop with your hook and tighten.'] },
  { id: 'ch', craft: 'c', name: 'Chain (ch)', steps: [
    'With a loop on the hook, wrap the yarn over the hook.',
    'Pull it through the loop on the hook. That is one chain.'] },
  { id: 'slst', craft: 'c', name: 'Slip stitch (sl st)', steps: [
    'Insert the hook into the stitch.',
    'Yarn over and pull through the stitch and the loop on the hook in one go.'] },
  { id: 'sc', craft: 'c', name: 'Single crochet (sc)', steps: [
    'Insert the hook into the stitch, yarn over and pull up a loop (2 loops on the hook).',
    'Yarn over and pull through both loops.'] },
  { id: 'hdc', craft: 'c', name: 'Half double crochet (hdc)', steps: [
    'Yarn over, insert the hook into the stitch, yarn over and pull up a loop (3 loops on the hook).',
    'Yarn over and pull through all 3 loops.'] },
  { id: 'dc', craft: 'c', name: 'Double crochet (dc)', steps: [
    'Yarn over, insert the hook into the stitch, yarn over and pull up a loop (3 loops on the hook).',
    'Yarn over and pull through 2 loops.',
    'Yarn over and pull through the last 2 loops.'] },
  { id: 'ring', craft: 'c', name: 'Magic ring', steps: [
    'Wrap the yarn twice around two fingers to make a ring.',
    'Insert the hook under the ring, pull up a loop and chain 1.',
    'Work your stitches into the ring, then pull the tail to close it.'] },
  { id: 'sc2tog', craft: 'c', name: 'Single crochet decrease (sc2tog)', steps: [
    'Insert the hook into the next stitch and pull up a loop.',
    'Insert the hook into the following stitch and pull up another loop (3 loops on the hook).',
    'Yarn over and pull through all 3 loops.'] }
];
