#!/bin/bash
# 13 frames of a gentle turn (-30..+18 deg), 320 px; two workers
Y=-30,-26,-22,-18,-14,-10,-6,-2,2,6,10,14,18
env/bin/python props.py fin 320 48 $Y clinic pharmacy store grooming boarding > a.log 2>&1 &
env/bin/python props.py fin 320 48 $Y shelter urgent partners all > b.log 2>&1 &
wait; echo ALLDONE
